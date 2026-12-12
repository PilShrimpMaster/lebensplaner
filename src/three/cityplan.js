// Stadtplan der 3D-Stadt: Straßenraster, Grundstücke, abwechslungsreiche Gebäude und Bäume.
// Jedes Gebäude steht auf einem eigenen Grundstück innerhalb eines Blocks. Blöcke liegen zwischen
// den Straßen, daher steht nichts auf der Straße und nichts ineinander.
import { LAND, GLADES, BRIDGES, ISLANDS, LAKES, CHANNELS, TRAILS, HUT, S, w, rng, gladesEdge } from './world3d.js';

/* ---------- Küsten als Polygone (dieselbe Catmull-Rom-Kurve wie die 3D-Extrusion) ---------- */
function catmull(p0, p1, p2, p3, t) {
  const v0 = (p2 - p0) * 0.5, v1 = (p3 - p1) * 0.5, t2 = t * t, t3 = t2 * t;
  return (2 * p1 - 2 * p2 + v0 + v1) * t3 + (-3 * p1 + 3 * p2 - 2 * v0 - v1) * t2 + v0 * t + p1;
}
function outline(pts, n = 12) {
  const out = [], L = pts.length, P = i => pts[Math.max(0, Math.min(L - 1, i))];
  for (let i = 0; i < L - 1; i++) for (let s = 0; s < n; s++) {
    const t = s / n, a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2);
    out.push([catmull(a[0], b[0], c[0], d[0], t), catmull(a[1], b[1], c[1], d[1], t)]);
  }
  out.push(pts[L - 1]);
  return out;
}
/** Geschlossene, rundum glatte Kurve (für Seen) */
function loop(pts, n = 6) {
  const out = [], L = pts.length, P = i => pts[(i + L) % L];
  for (let i = 0; i < L; i++) for (let s = 0; s < n; s++) {
    const t = s / n, a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2);
    out.push([catmull(a[0], b[0], c[0], d[0], t), catmull(a[1], b[1], c[1], d[1], t)]);
  }
  return out;
}
/** Wie outline, aber kurze Abschnitte werden weniger fein unterteilt (spart Rechenzeit bei der welligen Küste) */
function outlineAdaptive(pts, n = 12, step = 3) {
  const out = [], L = pts.length, P = i => pts[Math.max(0, Math.min(L - 1, i))];
  for (let i = 0; i < L - 1; i++) {
    const b = P(i), c = P(i + 1), m = Math.max(1, Math.min(n, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step)));
    for (let s = 0; s < m; s++) { const t = s / m, a = P(i - 1), d = P(i + 2); out.push([catmull(a[0], b[0], c[0], d[0], t), catmull(a[1], b[1], c[1], d[1], t)]); }
  }
  out.push(pts[L - 1]);
  return out;
}
export function inPoly(poly, x, y) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
let POLY;
const polys = () => POLY || (POLY = { main: outlineAdaptive(LAND.mainland), glades: outlineAdaptive(GLADES), beach: outline(LAND.beach), key: outline(LAND.key), islands: ISLANDS.map(i => outline([...i.pts, i.pts[0]], 8)), lakes: LAKES.map(l => loop(l, 6)) });
export const islandPolys = () => polys().islands;
/** Schneller Test „auf dem Festland?“: Raster mit vorberechneten Zellen, nur Zellen an der Küste rechnen genau */
let MAINGRID;
const MG = { x0: -100, y0: -130, c: 2, nx: 190, ny: 250 };
function inMain(x, y) {
  const P = polys();
  if (!MAINGRID) {
    MAINGRID = new Uint8Array(MG.nx * MG.ny);
    const pts = P.main;
    for (let k = 0; k < pts.length; k++) {
      const [a, b] = pts[k], [c, d] = pts[(k + 1) % pts.length], n = Math.ceil(Math.hypot(c - a, d - b) / 0.5) + 1;
      for (let t = 0; t <= n; t++) { const px = a + (c - a) * t / n, py = b + (d - b) * t / n; const i = Math.floor((px - MG.x0) / MG.c), j = Math.floor((py - MG.y0) / MG.c); for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) { const ii = i + di, jj = j + dj; if (ii >= 0 && jj >= 0 && ii < MG.nx && jj < MG.ny) MAINGRID[ii * MG.ny + jj] = 3; } }
    }
    for (let j = 0; j < MG.ny; j++) { // Zeile für Zeile: Schnittpunkte mit der Küste, dazwischen innen
      const y = MG.y0 + (j + 0.5) * MG.c, xs = [];
      for (let k = 0, l = pts.length - 1; k < pts.length; l = k++) { const [xi, yi] = pts[k], [xj, yj] = pts[l]; if ((yi > y) !== (yj > y)) xs.push((xj - xi) * (y - yi) / (yj - yi) + xi); }
      xs.sort((a, b) => a - b);
      for (let i = 0; i < MG.nx; i++) { const q = i * MG.ny + j; if (MAINGRID[q]) continue; const x = MG.x0 + (i + 0.5) * MG.c; let c = 0; while (c < xs.length && xs[c] < x) c++; MAINGRID[q] = c % 2 ? 1 : 2; }
    }
  }
  const i = Math.floor((x - MG.x0) / MG.c), j = Math.floor((y - MG.y0) / MG.c);
  if (i < 0 || j < 0 || i >= MG.nx || j >= MG.ny) return false;
  const v = MAINGRID[i * MG.ny + j];
  return v === 3 ? inPoly(P.main, x, y) : v === 1;
}
/** Everglades = alles westlich der geschwungenen Grenze */
const inGlades = (x, y) => x < gladesEdge(y);
export const gladesPoly = () => polys().glades;
export const lakePolys = () => polys().lakes;
/** Abstand eines Punkts zu einer Linie aus Punkten */
export function distLine(line, x, y) {
  let d = Infinity;
  for (let i = 0; i < line.length - 1; i++) { const [a, b] = line[i], [c, e] = line[i + 1]; const L2 = (c - a) ** 2 + (e - b) ** 2 || 1; const t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (e - b)) / L2)); d = Math.min(d, Math.hypot(x - a - t * (c - a), y - b - t * (e - b))); }
  return d;
}
export const smoothLine = (pts, n = 8) => outline(pts, n);
/** Wasserläufe der Everglades: geglättet und leicht geschlängelt; je Punkt [x, y, halbe Breite] (läuft an den Enden spitz aus) */
let CHAN;
export function channelLines() {
  if (CHAN) return CHAN;
  CHAN = CHANNELS.map((c, ci) => {
    const base = outline(c, 14), out = [];
    let len = 0; const acc = base.map((p, i) => (i ? (len += Math.hypot(p[0] - base[i - 1][0], p[1] - base[i - 1][1])) : 0));
    base.forEach(([x, y], i) => {
      const [a, b] = base[Math.max(0, i - 1)], [cx, cy] = base[Math.min(base.length - 1, i + 1)];
      const L = Math.hypot(cx - a, cy - b) || 1, nx = -(cy - b) / L, ny = (cx - a) / L, s = acc[i];
      const end = Math.min(1, s / 9, (len - s) / 9);
      const m = Math.min(1, s / 6, (len - s) / 6) * (2.2 * Math.sin(s * 0.33 + ci) + 0.9 * Math.sin(s * 0.8 + ci * 2));
      out.push([x + nx * m, y + ny * m, (1.0 + 0.35 * Math.sin(s * 0.17 + ci * 3)) * Math.pow(Math.max(0.05, end), 0.6) * 1.35]);
    });
    return out;
  });
  return CHAN;
}
const ring = (x, y, m) => [[x, y], [x - m, y - m], [x + m, y - m], [x - m, y + m], [x + m, y + m]];
/** Liegt der Punkt (mit Abstand m) auf bebaubarem Festland, also nicht im Wasser und nicht in den Everglades? */
export function urban(x, y, m = 0) {
  const P = polys();
  return x >= 104 && ring(x, y, m).every(([a, b]) => inMain(a, b) && !inGlades(a, b));
}

/* ---------- Straßennetz nach dem Vorbild Miamis (Kartenpunkte) ----------
 * Miami ist kein einheitliches Raster: Hauptachsen folgen der Bucht (Biscayne Blvd, Brickell Ave, Bayshore),
 * US-1 läuft schräg nach Südwesten, Coral Way schwingt als Allee nach Westen, I-95 zieht in Bögen nach Süden.
 * Jedes Viertel hat ein eigenes Straßenmuster: enges Raster in Downtown, gedrehtes Raster in Brickell und
 * „The Roads“, geschwungene Straßen in Coral Gables, verwinkelte Wege unter Bäumen in Coconut Grove. */
export const PLAZA = [221, 57, 247, 83];
export const PLAZA_GROUND = [221.3, 57.5, 246.7, 82.7];
// Reservierte Flächen für besondere Orte und Wahrzeichen (Kartenpunkte)
export const RESERVED = { campus: [109, 197, 121, 209], skyline: [193, 115, 205, 127], home: [235, 228, 255, 253.5], freedom: [221, 85, 233, 97], domino: [137, 115, 149, 127], freundin: [137, 211, 149, 223], stadium: [151, 169, 176, 181],
  mtower: [221.8, 99.8, 232.2, 110.2], arena: [235.8, 29.8, 246.2, 40.2], museum: [235.8, 15.8, 246.2, 26.2],
  wynwood: [207.8, 1.8, 232.2, 12.2], vizcaya: [235.8, 197.8, 246.2, 208.2], ballpark: [151.8, 127.8, 176.2, 138.2] };
export const WHEEL = [343.5, -100]; // Riesenrad am Nordende von Miami Beach (Freizeit)
export const CLINIC = [306, 252];
export const reservedCenter = k => { const [a, b, c, d] = RESERVED[k]; return w((a + c) / 2, (b + d) / 2); };
export const TRACK = [318, 254];
export const PORT = [190, -112, 262, -86.2];
const KEEP = [PORT, PLAZA, [250, 242, 266, 258], [326, 242, 342, 258], ...Object.values(RESERVED)];
const inRect = ([x0, y0, x1, y1], x, y, m = 0) => x >= x0 - m && x <= x1 + m && y >= y0 - m && y <= y1 + m;

/** Hauptstraßen als geschwungene Linien: { pts, wd } */
export const ARTERIALS = [
  { id: 'i95', wd: 3.4, pts: [[176, -84], [177, -50], [174, -12], [178, 28], [186, 62], [190, 92], [188, 112], [184, 140], [182, 166], [178, 196], [173, 230], [170, 270], [168, 322]] },
  { id: 'port', wd: 2.8, pts: [[176, -84], [205, -84.5], [232, -84], [248, -84]] },
  { id: 'bisc', wd: 3, pts: [[234, -84], [234.5, -52], [234, -14], [234, 14], [234, 28], [234, 42], [229, 50], [219, 58], [217, 76], [217, 96], [218, 112]] },
  { id: 'brickell', wd: 3, pts: [[236, 112], [241, 124], [244, 139], [242, 156], [238, 172], [234, 186], [230.5, 200], [231, 213], [240, 221.5], [248, 224]] },
  { id: 'ocho', wd: 2.8, pts: [[97, 112], [140, 112], [180, 112], [218, 112], [236, 112], [248, 112]] },
  { id: 'coral', wd: 2.8, pts: [[218, 124], [202, 133], [184, 141], [166, 151], [148, 159], [130, 167], [106, 176]] },
  { id: 'us1', wd: 3, pts: [[241, 123], [232, 132], [223, 145], [213, 161], [203, 178], [193, 196], [181, 214], [166, 232], [151, 251], [137, 274], [125, 302], [118, 322]] },
  { id: 'main', wd: 2.6, pts: [[231, 213], [223, 225], [214, 236], [203, 245], [190, 251], [178, 261], [165, 276], [152, 288]] },
  { id: 'n36', wd: 2.8, pts: [[106, -18], [128, -13], [150, -16], [176, -13], [205, -14], [234, -14], [248, -14]] },
  { id: 'venetian', wd: 2.6, pts: [[186, 46], [204, 43], [220, 42], [234, 42], [248, 42]] },
  { id: 'indus', wd: 2.6, pts: [[220, -84], [218, -62], [221, -38], [219, -14]] },
  { id: 'sr836', wd: 2.8, pts: [[104, 76], [128, 72], [152, 68], [172, 66], [186, 62]] },
  { id: 'lejeune', wd: 2.6, pts: [[131, 112], [130, 140], [127, 167], [129, 195], [133, 232], [130, 262], [127, 300]] },
  { id: 'nw27', wd: 2.6, pts: [[143, -80], [144, -46], [141, -14], [140, 24], [138, 72], [140, 112]] },
  { id: 'bird', wd: 2.6, pts: [[106, 258], [124, 256], [140, 252], [151, 251]] },
  { id: 'bkey', wd: 2.4, pts: [[244, 139], [252, 139]] },
];
/** Viertel: Mittelpunkt, Drehung (Grad), Abstände der Straßen, Muster und Bebauung */
export const PATCHES = [
  { id: 'downtown', c: [226, 124], ang: 0, s: [17, 15], kind: 'grid', style: 'downtown', wgt: 1.1 },
  { id: 'brickell', c: [234, 168], ang: 22, s: [15, 18], kind: 'grid', style: 'downtown' },
  { id: 'overtown', c: [198, 84], ang: 0, s: [17, 13], kind: 'grid', style: 'midrise' },
  { id: 'edgewater', c: [214, 24], ang: 5, s: [19, 13], kind: 'grid', style: 'midrise' },
  { id: 'haiti', c: [204, -36], ang: -4, s: [22, 15], kind: 'grid', style: 'suburb' },
  { id: 'industry', c: [210, -66], ang: 0, s: [28, 22], kind: 'grid', style: 'industry', wgt: 0.8 },
  { id: 'allapattah', c: [156, 22], ang: 3, s: [21, 14], kind: 'grid', style: 'suburb' },
  { id: 'brownsville', c: [146, -46], ang: -2, s: [20, 15], kind: 'grid', style: 'suburb' },
  { id: 'west', c: [120, 40], ang: 0, s: [20, 14], kind: 'grid', style: 'suburb' },
  { id: 'havana', c: [166, 100], ang: 0, s: [16, 11], kind: 'grid', style: 'havana' },
  { id: 'flagami', c: [118, 130], ang: 0, s: [18, 13], kind: 'grid', style: 'suburb' },
  { id: 'shenandoah', c: [186, 158], ang: 0, s: [19, 13], kind: 'grid', style: 'suburb' },
  { id: 'roads', c: [214, 186], ang: 45, s: [15, 15], kind: 'grid', style: 'midrise', wgt: 0.8 },
  { id: 'gables', c: [138, 214], ang: 8, s: [20, 16], kind: 'curvy', style: 'gables', wgt: 1.25 },
  { id: 'grove', c: [204, 244], ang: -20, s: [16, 14], kind: 'organic', style: 'grove' },
  { id: 'south', c: [150, 298], ang: -12, s: [22, 16], kind: 'curvy', style: 'suburb' },
  { id: 'kendall', c: [114, 276], ang: 0, s: [22, 17], kind: 'grid', style: 'suburb' },
];
// Kreisverkehre in Coral Gables (Mittelpunkt, Radius)
export const ROUNDABOUTS = [[146, 196, 3.6], [123, 236, 3.6]];

const deg = Math.PI / 180;
const patchOf = (x, y) => {
  let best = null, bd = 1e9;
  for (const p of PATCHES) {
    const d = Math.hypot(x - p.c[0], y - p.c[1]) / (p.wgt || 1) + 3.5 * Math.sin(x * 0.071 + y * 0.053 + p.c[0]) + 2.5 * Math.sin(y * 0.11 - x * 0.04);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
};
const lineLen = pts => pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
/** nächster Punkt auf einer Polylinie: [abstand, x, y, tx, ty] */
function nearestOn(line, x, y) {
  let best = [1e9, 0, 0, 1, 0];
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, ay] = line[i], [bx, by] = line[i + 1], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-9;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)), px = ax + dx * t, py = ay + dy * t, d = Math.hypot(x - px, y - py);
    if (d < best[0]) { const L = Math.sqrt(L2); best = [d, px, py, dx / L, dy / L]; }
  }
  return best;
}
function segX(ax, ay, bx, by, cx, cy, dx, dy) {
  const rx = bx - ax, ry = by - ay, sx = dx - cx, sy = dy - cy, den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((cx - ax) * sy - (cy - ay) * sx) / den, u = ((cx - ax) * ry - (cy - ay) * rx) / den;
  return t >= -1e-9 && t <= 1 + 1e-9 && u >= -1e-9 && u <= 1 + 1e-9 ? [t, u, ax + rx * t, ay + ry * t] : null;
}

let NET;
/** Baut das ganze Straßennetz und teilt es an allen Kreuzungen: Kanten { pts, wd, major } (Kartenpunkte) */
export function roadNet() {
  if (NET) return NET;
  const art = ARTERIALS.map(a => ({ pts: a.pts.length > 2 ? outline(a.pts, 6) : a.pts, wd: a.wd, major: true, id: a.id }));
  const artNear = (x, y) => { let b = [1e9]; for (const a of art) { const n = nearestOn(a.pts, x, y); if (n[0] < b[0]) b = n; } return b; };
  const lines = [...art];
  // Kreisverkehre
  for (const [cx, cy, R] of ROUNDABOUTS) lines.push({ pts: Array.from({ length: 21 }, (_, i) => [cx + Math.cos(i / 20 * Math.PI * 2) * R, cy + Math.sin(i / 20 * Math.PI * 2) * R]), wd: 2.2, major: false, ring: true });

  // Nebenstraßen je Viertel (an Viertelgrenzen keine doppelten, eng parallelen Straßen)
  const taken = new Map(), TC = 4, tkey = (x, y) => Math.floor(x / TC) + ',' + Math.floor(y / TC);
  const crowded = (x, y, dx, dy, pid) => {
    const i0 = Math.floor(x / TC), j0 = Math.floor(y / TC);
    for (let i = i0 - 2; i <= i0 + 2; i++) for (let j = j0 - 2; j <= j0 + 2; j++) for (const q of taken.get(i + ',' + j) || [])
      if (q[4] !== pid && Math.hypot(q[0] - x, q[1] - y) < 6.5 && Math.abs(q[2] * dx + q[3] * dy) > 0.8) return true;
    return false;
  };
  PATCHES.forEach((p, pi) => {
    const r = rng(300 + pi * 71), a = p.ang * deg, ca = Math.cos(a), sa = Math.sin(a), R = 80;
    const toM = (u, v) => [p.c[0] + u * ca - v * sa, p.c[1] + u * sa + v * ca];
    const amp = p.kind === 'curvy' ? 3.4 : p.kind === 'organic' ? 4.5 : 0;
    const drop = p.kind === 'organic' ? 0.3 : p.style === 'suburb' ? 0.14 : p.style === 'gables' ? 0.12 : 0;
    for (const fam of [0, 1]) {
      const sp = p.s[fam], off = r() * sp, dirx = fam ? -sa : ca, diry = fam ? ca : sa;
      for (let k = -R; k <= R; k += sp) {
        const kk = k + off, id = Math.round(k / sp);
        let run = [];
        const flush = () => {
          if (run.length > 1) {
            // Wohnviertel: manche Stücke fallen weg, so entstehen unterschiedlich große Blöcke und Sackgassen
            if (drop) {
              let piece = [], lim = 12 + r() * 22, acc = 0;
              const keep = q => { if (q.length > 1 && r() > drop) lines.push({ pts: q, wd: 2.2, major: false, curvy: !!amp }); };
              for (let i = 0; i < run.length; i++) {
                piece.push(run[i]); if (i) acc += Math.hypot(run[i][0] - run[i - 1][0], run[i][1] - run[i - 1][1]);
                if (acc > lim) { keep(piece); piece = [run[i]]; acc = 0; lim = 12 + r() * 22; }
              }
              keep(piece);
            } else lines.push({ pts: run, wd: p.style === 'downtown' ? 2.4 : 2.2, major: false, curvy: !!amp });
          }
          run = [];
        };
        for (let t = -R; t <= R; t += 1) {
          const wob = amp ? amp * Math.sin(t * (p.kind === 'organic' ? 0.085 : 0.06) + id * 1.7 + fam * 2.1) + (p.kind === 'organic' ? 1.8 * Math.sin(t * 0.19 + id * 2.3) : 0) : 0;
          const [x, y] = fam === 0 ? toM(t, kk + wob) : toM(kk + wob, t);
          let ok = patchOf(x, y) === p && urban(x, y, 1.6) && !KEEP.some(q => inRect(q, x, y, 1.8)) && !ROUNDABOUTS.some(([cx, cy, R0]) => Math.hypot(x - cx, y - cy) < R0 + 0.3);
          if (ok) { const n = artNear(x, y); if (n[0] < 5.5 && Math.abs(n[3] * dirx + n[4] * diry) > 0.8) ok = false; }
          if (ok && crowded(x, y, dirx, diry, pi)) ok = false;
          if (ok) { run.push([x, y]); const k2 = tkey(x, y); if (!taken.has(k2)) taken.set(k2, []); taken.get(k2).push([x, y, dirx, diry, pi]); } else flush();
        }
        flush();
      }
    }
  });
  // vereinfachen (gerade Linien: nur Endpunkte) und zu kurze Stücke weglassen
  let all = lines.filter(l => l.major || l.ring || lineLen(l.pts) > 5).map(l => (l.major || l.ring ? l : { ...l, pts: l.curvy ? l.pts.filter((_, i) => i % 2 === 0 || i === l.pts.length - 1) : [l.pts[0], l.pts[l.pts.length - 1]] }));

  // Enden von Straßen geradeaus bis zur nächsten Straße verlängern (T-Kreuzungen statt loser Enden)
  const ends = (l, i, D) => {
    for (const end of [0, 1]) {
      const P = end ? l.pts[l.pts.length - 1] : l.pts[0], Q = end ? l.pts[l.pts.length - 2] : l.pts[1];
      const fx = P[0] - Q[0], fy = P[1] - Q[1], fl = Math.hypot(fx, fy) || 1, ux = fx / fl, uy = fy / fl;
      const R = [P[0] + ux * D, P[1] + uy * D];
      let best = null;
      all.forEach((o, j) => {
        if (j === i) return;
        for (let k = 0; k < o.pts.length - 1; k++) {
          const h = segX(P[0], P[1], R[0], R[1], o.pts[k][0], o.pts[k][1], o.pts[k + 1][0], o.pts[k + 1][1]);
          if (h && h[0] * D > 0.05 && (!best || h[0] < best[0])) best = h;
        }
      });
      if (!best) continue;
      const L = best[0] * D; let ok = true;
      for (let t = 0.5; t < L; t += 1) { const x = P[0] + ux * t, y = P[1] + uy * t; if (!urban(x, y, 0.5) || KEEP.some(q => inRect(q, x, y, 0.6))) { ok = false; break; } }
      if (!ok) continue;
      const tip = [P[0] + ux * (L + 0.25), P[1] + uy * (L + 0.25)];
      if (end) l.pts = [...l.pts, tip]; else l.pts = [tip, ...l.pts];
    }
  };
  all.forEach((l, i) => { if (!l.major && !l.ring) ends(l, i, 10); });
  all.forEach((l, i) => { if (l.major && l.id !== 'bkey' && l.id !== 'ocho') ends(l, i, 6); });

  // alle Schnittpunkte finden (Raster für die Suche)
  const C = 10, grid = new Map(), segsOf = [];
  all.forEach((l, li) => l.pts.forEach((p, k) => {
    if (k === l.pts.length - 1) return;
    const q = l.pts[k + 1];
    for (let i = Math.floor(Math.min(p[0], q[0]) / C); i <= Math.floor(Math.max(p[0], q[0]) / C); i++)
      for (let j = Math.floor(Math.min(p[1], q[1]) / C); j <= Math.floor(Math.max(p[1], q[1]) / C); j++) {
        const key = i + ',' + j; if (!grid.has(key)) grid.set(key, []); grid.get(key).push([li, k]);
      }
  }));
  const splits = all.map(() => []), seen = new Set();
  for (const list of grid.values()) for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) {
    const [l1, k1] = list[a], [l2, k2] = list[b];
    if (l1 === l2) continue;
    const key = l1 < l2 ? `${l1}:${k1}|${l2}:${k2}` : `${l2}:${k2}|${l1}:${k1}`; if (seen.has(key)) continue; seen.add(key);
    const A = all[l1].pts, B = all[l2].pts;
    const hit = segX(A[k1][0], A[k1][1], A[k1 + 1][0], A[k1 + 1][1], B[k2][0], B[k2][1], B[k2 + 1][0], B[k2 + 1][1]);
    if (!hit) continue;
    splits[l1].push([k1 + hit[0], hit[2], hit[3]]); splits[l2].push([k2 + hit[1], hit[2], hit[3]]);
  }
  // an den Schnittpunkten teilen
  const edges = [];
  all.forEach((l, li) => {
    const n = l.pts.length - 1, sp = splits[li].sort((a, b) => a[0] - b[0]);
    const cuts = [{ s: 0, x: l.pts[0][0], y: l.pts[0][1], j: false }];
    for (const [s0, x, y] of sp) {
      const last = cuts[cuts.length - 1];
      if (Math.hypot(x - last.x, y - last.y) < 0.4) { last.j = true; last.x = x; last.y = y; } else cuts.push({ s: s0, x, y, j: true });
    }
    const tail = cuts[cuts.length - 1], E = l.pts[n];
    if (Math.hypot(E[0] - tail.x, E[1] - tail.y) >= 0.4) cuts.push({ s: n, x: E[0], y: E[1], j: false });
    const pieces = [];
    for (let c = 0; c < cuts.length - 1; c++) {
      const A = cuts[c], B = cuts[c + 1], pts = [[A.x, A.y]];
      for (let k = Math.floor(A.s) + 1; k < B.s - 1e-6 && k <= n; k++) if (k > A.s + 1e-6) pts.push(l.pts[k]);
      pts.push([B.x, B.y]);
      pieces.push({ pts, j0: A.j, j1: B.j, len: lineLen(pts) });
    }
    pieces.forEach(pc => {
      if (!l.major && !l.ring && (!pc.j0 || !pc.j1) && pc.len < 1.5) return; // Überstand hinter einer T-Kreuzung
      if (pc.len < 0.3) return;
      edges.push({ pts: pc.pts, wd: l.wd, major: !!l.major, ring: !!l.ring });
    });
  });
  NET = { edges };
  return NET;
}

/* ---------- Farben ---------- */
const pick = (r, a) => a[Math.floor(r() * a.length)];
const TOWER = ['#c9d4e8', '#9fb3cf', '#d8e0ee', '#8aa0c0', '#b7c6de', '#e8e2d4', '#cfc6b8'];
const GLASS = ['#7fb4d8', '#5c8fb8', '#9cc9e0', '#6aa5c9', '#88c0c8'];
const PASTEL = ['#ffd1dc', '#b9f3e4', '#ffe7a8', '#cfe8ff', '#f7c6ff', '#fff3e0', '#d9f99d', '#fecaca'];
const HAVANA = ['#ffd0c2', '#ffe39a', '#a8ead2', '#bfe1f2', '#f8cfa4', '#f1e0a5', '#f6b8b4', '#bfeee3'];
const AWNING = ['#e63946', '#2a9d8f', '#1d3557', '#f4a261', '#ffffff'];
const VILLA = ['#f2d0a9', '#f5e1c8', '#efd9b4', '#fbe8d3', '#e8c39e'];
const TERRA = ['#c8553d', '#b5523b', '#d2693c', '#a84a32'];
const HOUSE = ['#f5ede0', '#e8dccb', '#f2e3d5', '#dfe7ef', '#fde68a', '#bae6fd', '#fbcfe8', '#ffffff'];
const ROOF = ['#6b7280', '#475569', '#8b5e3c', '#c8553d', '#2f6f73', '#94a3b8'];
const NEON = ['#ff3d8b', '#35e0ff', '#b46cff', '#ffe066'];
export const LEAF = ['#3fae5a', '#52bf63', '#2f9e50', '#63c96b'];
const TREE = ['#58b947', '#6cc24a', '#4caf50', '#7ccf5a', '#3e9e45', '#8bd35f'];
const MANGROVE = ['#2d5e3e', '#30663f', '#284f36'];

const B0 = 0.6; // Unterkante der Gebäude (Land-Oberkante ≈ 0.65)

/* ---------- Bausteine (Low-Poly) ----------
 * Teil: [art, x, y, z, breite, höhe, tiefe, farbe, drehung, neigung]
 * Arten: tw = Hochhauswand, gl = Glasfassade, tc = runder Glasturm, hw = Wand mit Fenstern,
 *        sf = Ladenfront (große Scheiben), bx = schlicht, cy = Zylinder, hip = Walmdach,
 *        gab = Satteldach (First entlang z), aw = gestreifte Markise, neon = Leuchtband
 * Stockwerke sind 0.3 hoch; die Fassaden-Shader setzen die Fenster passend an jede Wand. */
const FLOOR = 0.3, GF = 0.26;
const WALL = ['#f6f1e7', '#fbf8f2', '#efe6d6', '#f3e4d0', '#e8edf1', '#fff7ea'];
const SOFT = ['#f7d9b5', '#cfe6f2', '#f6cdc4', '#d8eccf', '#f3e2a9', '#e3d5f2'];
const TRIM = ['#e5484d', '#2f80ed', '#16a3a3', '#f2994a', '#8b5e3c', '#5b6b7f', '#d94f70'];
const FRAME = ['#f4f6f8', '#e6eaee', '#d3dae2', '#ffffff'];
const ROT = { '0,1': 0, '0,-1': Math.PI, '1,0': Math.PI / 2, '-1,0': -Math.PI / 2 };

/** Klimagerät mit Lüfter */
function ac(P, x, y, z, r) {
  const turn = r() < 0.5;
  P.push(['bx', x, y, z, turn ? 0.09 : 0.13, 0.075, turn ? 0.13 : 0.09, '#eef1f4'], ['cy', x + (turn ? 0 : 0.025), y + 0.075, z + (turn ? 0.025 : 0), 0.055, 0.008, 0.055, '#5b6472']);
}

/** Flachdach: kräftige farbige Brüstung mit Blende, hellgraue Dachfläche, Klimageräte, manchmal ein Wassertank */
function flatRoof(P, x, top, z, fw, fd, r, rim = pick(r, TRIM), extras = true) {
  const t = 0.035, W = fw + 0.04, D = fd + 0.04, h = 0.08;
  P.push(['bx', x, top - 0.055, z, fw + 0.03, 0.06, fd + 0.03, rim]); // Blende unter der Brüstung
  P.push(['bx', x, top, z + D / 2 - t / 2, W, h, t, rim], ['bx', x, top, z - D / 2 + t / 2, W, h, t, rim],
    ['bx', x + W / 2 - t / 2, top, z, t, h, D - 2 * t, rim], ['bx', x - W / 2 + t / 2, top, z, t, h, D - 2 * t, rim]);
  P.push(['bx', x, top, z, W - 0.02, 0.025, D - 0.02, '#d5d8dd']);
  if (!extras) return rim;
  const n = Math.max(1, Math.min(3, Math.floor(fw * fd * 5 * r() + 0.6)));
  for (let k = 0; k < n; k++) ac(P, x + (r() - 0.5) * (fw - 0.2), top + 0.025, z + (r() - 0.5) * (fd - 0.2), r);
  if (fw * fd > 0.35 && r() < 0.35) { const tx = x + (r() - 0.5) * (fw - 0.25), tz = z + (r() - 0.5) * (fd - 0.25); P.push(['cy', tx, top + 0.025, tz, 0.13, 0.15, 0.13, '#b9bec6'], ['cy', tx, top + 0.175, tz, 0.14, 0.02, 0.14, '#8d939c']); }
  return rim;
}

/** Gesims-Band rund um das Gebäude */
const band = (P, x, y, z, fw, fd, col, h = 0.025, o = 0.03) => P.push(['bx', x, y, z, fw + o, h, fd + o, col]);

/** Schräge, gestreifte Markise an der Seite face = [fx, fz] */
function awning(P, x, y, z, fw, fd, face, col, share = 0.82) {
  const [fx, fz] = face, along = fx ? fd : fw, dep = 0.12;
  P.push(['aw', x + fx * (fw / 2 + dep * 0.4), y, z + fz * (fd / 2 + dep * 0.4), along * share, 0.012, dep, col, ROT[face.join(',')], 0.6]);
}

/** Pflanzkübel links und rechts vor der Tür */
function planters(P, x, z, fw, fd, face) {
  const [fx, fz] = face, along = fx ? fd : fw;
  for (const s of [-1, 1]) {
    const px = x + fx * (fw / 2 + 0.05) + (fx ? 0 : s * along * 0.42), pz = z + fz * (fd / 2 + 0.05) + (fz ? 0 : s * along * 0.42);
    P.push(['bx', px, B0 + 0.04, pz, 0.05, 0.04, 0.05, '#8a6a4a'], ['bx', px, B0 + 0.08, pz, 0.04, 0.05, 0.04, '#3f9b4a']);
  }
}

/** Laden mit großer Schaufensterfront, Markise und farbiger Dachkante (1–2 Geschosse) */
function shop(P, x, z, fw, fd, r, face, walls = WALL) {
  const wall = pick(r, walls), trim = pick(r, TRIM), two = r() < 0.5;
  P.push(['sf', x, B0, z, fw, GF, fd, wall]);
  let top = B0 + GF;
  if (two) { band(P, x, top - 0.012, z, fw, fd, '#ffffff'); P.push(['hw', x, top, z, fw, FLOOR + 0.06, fd, wall]); top += FLOOR + 0.06; }
  else { P.push(['bx', x, top, z, fw, 0.07, fd, wall]); top += 0.07; }
  flatRoof(P, x, top, z, fw, fd, r, trim);
  awning(P, x, B0 + GF - 0.005, z, fw, fd, face, pick(r, AWNING));
  if (r() < 0.4) { const back = face.map(v => -v); awning(P, x, B0 + GF - 0.005, z, fw, fd, [back[1] || 0, back[0] || 0].map(v => v), pick(r, AWNING), 0.7); }
  if (!two && r() < 0.6) { // Schildtafel (ohne Schrift) an der Front
    const [fx, fz] = face;
    P.push(['bx', x + fx * (fw / 2 + 0.03), top - 0.06, z + fz * (fd / 2 + 0.03), fx ? 0.02 : fw * 0.5, 0.08, fx ? fd * 0.5 : 0.02, trim]);
  }
  if (r() < 0.6) planters(P, x, z, fw, fd, face);
  return top;
}

/** Wohnhaus mit Stockwerksbändern, Balkonen und Dachaufbauten */
function apartment(P, x, z, fw, fd, r, face, maxFloors = 5) {
  const nf = 2 + Math.floor(r() * (maxFloors - 1)), wall = pick(r, r() < 0.45 ? SOFT : WALL), trim = pick(r, TRIM);
  let y = B0;
  if (r() < 0.5) { P.push(['sf', x, y, z, fw, GF, fd, wall]); awning(P, x, y + GF - 0.005, z, fw, fd, face, pick(r, AWNING)); y += GF; band(P, x, y - 0.015, z, fw, fd, trim, 0.03, 0.04); }
  const h = nf * FLOOR + 0.06;
  P.push(['hw', x, y, z, fw, h, fd, wall]);
  const bandCol = r() < 0.5 ? '#ffffff' : trim;
  for (let k = 1; k < nf; k++) band(P, x, y + k * FLOOR - 0.012, z, fw, fd, bandCol, 0.022);
  if (r() < 0.55) { // Balkone unter jedem Fenster der Vorderseite
    const [fx, fz] = face, along = fx ? fd : fw, n = Math.max(1, Math.floor(along * 2.4 + 0.35)), cw = along / n;
    for (let k = 0; k < nf; k++) for (let i = 0; i < n; i++) {
      const o = -along / 2 + (i + 0.5) * cw, by = y + k * FLOOR + 0.01;
      const cx = x + fx * (fw / 2 + 0.035) + (fx ? 0 : o), cz = z + fz * (fd / 2 + 0.035) + (fz ? 0 : o);
      P.push(['bx', cx, by, cz, fx ? 0.07 : cw * 0.8, 0.018, fx ? cw * 0.8 : 0.07, '#f1f3f5']);
      P.push(['bx', cx + fx * 0.033, by + 0.018, cz + fz * 0.033, fx ? 0.008 : cw * 0.8, 0.055, fx ? cw * 0.8 : 0.008, trim]);
    }
  }
  flatRoof(P, x, y + h, z, fw, fd, r, trim);
  return y + h;
}

/** Bürohochhaus: Glasfassade oder helle Lochfassade, Lobby aus Glas, Stufen mit Dachterrassen */
function tower(P, x, z, fw, fd, H, r) {
  const glass = r() < 0.6, frame = pick(r, FRAME), wallC = pick(r, WALL.concat(TOWER)), kind = glass ? 'gl' : 'tw', col = glass ? frame : wallC;
  const trim = r() < 0.5 ? '#ffffff' : pick(r, TRIM), style = r();
  P.push(['sf', x, B0, z, fw, FLOOR, fd, '#eef1f4']);
  band(P, x, B0 + FLOOR, z, fw, fd, '#ffffff', 0.04, 0.08); // Vordach
  const y0 = B0 + FLOOR + 0.04, body = Math.max(FLOOR * 2, Math.round((H - FLOOR) / FLOOR) * FLOOR);
  let top = y0 + body;
  if (style < 0.2 && Math.abs(fw - fd) < 0.3 && fw > 0.7) {
    const d = Math.min(fw, fd);
    P.push(['tc', x, y0, z, d, body + 0.06, d, frame], ['cy', x, top + 0.06, z, d * 1.04, 0.06, d * 1.04, trim], ['cy', x, top + 0.12, z, d * 0.5, 0.18, d * 0.5, '#e5e7eb']);
    top += 0.3;
  } else if (style < 0.55 && body > 1.8) {
    // drei Stufen; auf den unteren Stufen Dachterrassen mit Pflanzen
    const hs = [0.55, 0.28, 0.17].map(f => Math.max(FLOOR, Math.round(body * f / FLOOR) * FLOOR)), ws = [1, 0.78, 0.56];
    let y = y0;
    hs.forEach((h, i) => {
      const w2 = fw * ws[i], d2 = fd * ws[i];
      P.push([kind, x, y, z, w2, h + 0.06, d2, col]);
      if (i < 2) {
        flatRoof(P, x, y + h + 0.06, z, w2, d2, r, trim, false);
        const nw = fw * ws[i + 1];
        for (const s of [-1, 1]) P.push(['bx', x + s * (w2 + nw) / 4, y + h + 0.085, z + d2 / 2 - 0.06, 0.06, 0.06, 0.05, '#3f9b4a']);
      } else flatRoof(P, x, y + h + 0.06, z, w2, d2, r, trim);
      y += h + 0.06;
    });
    top = y;
  } else {
    P.push([kind, x, y0, z, fw, body + 0.06, fd, col]);
    if (!glass) for (let k = 4; k < body / FLOOR - 1; k += 4) band(P, x, y0 + k * FLOOR - 0.015, z, fw, fd, trim, 0.03, 0.035);
    else for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) P.push(['bx', x + sx * (fw / 2 - 0.02), y0, z + sz * (fd / 2 - 0.02), 0.06, body + 0.06, 0.06, frame]); // Eckpfeiler
    flatRoof(P, x, top + 0.06, z, fw, fd, r, trim);
    P.push(['bx', x, top + 0.085, z, fw * 0.38, 0.18, fd * 0.38, '#dfe3e8']); // Technikaufbau
    top += 0.26;
  }
  if (H > 5.5 && r() < 0.6) P.push(['bx', x + (r() - 0.5) * 0.2, top, z, 0.035, 0.5 + r() * 0.5, 0.035, '#9ca3af']);
}

const WHITE = ['#ffffff', '#f8f6f1', '#f3f4f6', '#fbf7ee'];

/* ---------- Industriegebiet ---------- */
const IND_WALL = ['#cfd6de', '#b8c4cf', '#e2dccf', '#a9b8c6', '#d9d4c7', '#c7cfc3'];
const IND_ROOF = ['#7b8794', '#8f9aa6', '#6b7785', '#a0a9b3'];
/** Halle mit Rolltoren, Laderampe und flachem Satteldach */
function warehouse(P, x, z, fw, fd, r, alongX) {
  const H = 0.36 + r() * 0.2, wall = pick(r, IND_WALL), roof = pick(r, IND_ROOF);
  P.push(['iw', x, B0, z, fw, H, fd, wall]);
  P.push(alongX ? ['gab', x, B0 + H, z, fw + 0.04, 0.12, fd + 0.04, roof] : ['gab', x, B0 + H, z, fd + 0.04, 0.12, fw + 0.04, roof, Math.PI / 2]);
  band(P, x, B0 + H - 0.03, z, fw, fd, '#f2994a', 0.03, 0.02); // farbiger Streifen unter dem Dach
  const n = Math.max(2, Math.floor((alongX ? fw : fd) / 0.2)), along = alongX ? fw : fd;
  for (const sd of [-1, 1]) for (let k = 0; k < n; k++) {
    const o = -along / 2 + (k + 0.5) * along / n;
    if (alongX) P.push(['bx', x + o, B0, z + sd * (fd / 2 + 0.004), along / n * 0.62, 0.22, 0.01, '#5b6472']);
    else P.push(['bx', x + sd * (fw / 2 + 0.004), B0, z + o, 0.01, 0.22, along / n * 0.62, '#5b6472']);
  }
  if (alongX) P.push(['bx', x, B0, z + fd / 2 + 0.05, fw * 0.9, 0.05, 0.08, '#b8b2a7']); else P.push(['bx', x + fw / 2 + 0.05, B0, z, 0.08, 0.05, fd * 0.9, '#b8b2a7']);
  for (let k = 0; k < 2; k++) P.push(['bx', x + (r() - 0.5) * fw * 0.5, B0 + H + 0.06, z + (r() - 0.5) * fd * 0.5, 0.08, 0.06, 0.08, '#d5d9de']); // Lüfter
}
/** Tanklager: runde Tanks mit Deckel und Rohrleitung */
function tanks(P, x, z, I, r) {
  const n = r() < 0.5 ? 2 : 3, R = I / (n + 0.6);
  for (let k = 0; k < n; k++) {
    const tx = x - I / 2 + R * 0.8 + k * (I - R * 1.6) / Math.max(1, n - 1), tz = z + (r() - 0.5) * 0.2, h = 0.4 + r() * 0.35;
    P.push(['cy', tx, B0, tz, R, h, R, k % 2 ? '#e9edf1' : '#d6dce3'], ['cy', tx, B0 + h, tz, R * 1.04, 0.03, R * 1.04, '#f2994a'], ['cy', tx, B0 + h + 0.03, tz, R * 0.5, 0.05, R * 0.5, '#b7bec7']);
  }
  P.push(['bx', x, B0 + 0.12, z + 0.38, I * 0.9, 0.03, 0.03, '#9aa3ad'], ['bx', x, B0 + 0.06, z + 0.38, I * 0.9, 0.012, 0.012, '#9aa3ad']);
}
/** Fabrik mit Sheddach-Hallen und Schornstein */
function factory(P, x, z, I, r) {
  const fw = I - 0.12, fd = I * 0.62, H = 0.42, wall = pick(r, IND_WALL);
  P.push(['iw', x, B0, z - I * 0.12, fw, H, fd, wall]);
  for (let k = 0; k < 4; k++) { // Sheddach: schräge Dachreihen
    const zz = z - I * 0.12 - fd / 2 + (k + 0.5) * fd / 4;
    P.push(['gab', x, B0 + H, zz, fd / 4, 0.1, fw, k % 2 ? '#8f9aa6' : '#7b8794', Math.PI / 2]);
  }
  const cx = x + fw * 0.32, cz = z + I * 0.3;
  P.push(['cy', cx, B0, cz, 0.16, 0.9, 0.16, '#c2453b'], ['cy', cx, B0 + 0.9, cz, 0.17, 0.12, 0.17, '#f4f6f8'], ['cy', cx, B0 + 1.02, cz, 0.15, 0.25, 0.15, '#c2453b']);
  P.push(['iw', x - fw * 0.22, B0, z + I * 0.3, fw * 0.45, 0.3, I * 0.26, '#eef1f4']); // Bürotrakt
  flatRoof(P, x - fw * 0.22, B0 + 0.3, z + I * 0.3, fw * 0.45, I * 0.26, r, '#2f80ed', false);
}
/** Lagerplatz mit Containern auf Asphalt */
function yard(P, x, z, I, r) {
  P.push(['bx', x, B0, z, I + 0.1, 0.058, I + 0.1, '#a9a7a1']);
  const cols = ['#e63946', '#2a9d8f', '#f4a261', '#457b9d', '#e9c46a', '#f1f5f9'];
  for (let row = 0; row < 3; row++) for (let c = 0; c < 2; c++) {
    if (r() < 0.2) continue;
    const n = 1 + Math.floor(r() * 3), cx = x - I * 0.24 + c * I * 0.5, cz = z - I * 0.32 + row * I * 0.32;
    for (let k = 0; k < n; k++) P.push(['bx', cx, B0 + 0.058 + k * 0.13, cz, 0.5, 0.13, 0.2, pick(r, cols)]);
  }
}
function industrial(P, X, Z, I, r, trees) {
  const t = r();
  if (t < 0.45) {
    const alongX = r() < 0.5;
    if (r() < 0.5) warehouse(P, X, Z, I - 0.12, I * 0.66, r, true);
    else for (const sd of [-1, 1]) warehouse(P, alongX ? X : X + sd * I / 4, alongX ? Z + sd * I / 4 : Z, alongX ? I - 0.12 : I / 2 - 0.12, alongX ? I / 2 - 0.18 : I - 0.12, r, alongX);
  } else if (t < 0.65) factory(P, X, Z, I, r);
  else if (t < 0.83) tanks(P, X, Z, I, r);
  else yard(P, X, Z, I, r);
  if (r() < 0.4) tree(trees, X + (I / 2 - 0.1) * (r() < 0.5 ? 1 : -1), Z + (I / 2 - 0.1) * (r() < 0.5 ? 1 : -1), r, 0.12);
}

/** Haus mit Dach; ridgeX = First entlang x */
function house(P, x, z, fw, fd, H, wall, roof, kind, ridgeX, r = rng(Math.floor(x * 131 + z * 977))) {
  P.push(['bx', x, B0, z, fw + 0.04, 0.035, fd + 0.04, '#cfd3d8']); // Sockel
  P.push(['hw', x, B0 + 0.035, z, fw, H, fd, wall]);
  const rh = Math.min(fw, fd) * 0.5, top = B0 + 0.035 + H;
  if (kind === 'hip') P.push(['hip', x, top, z, fw + 0.12, rh, fd + 0.12, roof]);
  else if (kind === 'gab') P.push(ridgeX ? ['gab', x, top, z, fd + 0.12, rh, fw + 0.1, roof, Math.PI / 2] : ['gab', x, top, z, fw + 0.12, rh, fd + 0.1, roof]);
  else { flatRoof(P, x, top + 0.04, z, fw, fd, r); return; }
  P.push(['bx', x, top - 0.02, z, fw + 0.03, 0.025, fd + 0.03, '#ffffff']); // Traufe
  if (r() < 0.35) P.push(['bx', x + fw * 0.22, top + rh * 0.2, z + fd * 0.12, 0.06, rh * 0.75, 0.06, '#b8a89a']); // Schornstein
}

/* ---------- Bäume ----------
 * Palme: [x, z, höhe, richtung, neigung]  ·  Laubbaum: [x, z, kronenradius, farbe, boden] */
const palm = (out, x, z, r, h = 0.8 + r() * 0.45) => out.push([x, z, h, r() * Math.PI * 2, 0.05 + r() * 0.18]);
const tree = (out, x, z, r, s = 0.18 + r() * 0.1, cols = TREE) => out.push([x, z, s, pick(r, cols), B0 + 0.05]);

/** Bäume locker auf einer Fläche verteilen (mit Mindestabstand) */
function scatter(r, n, cx, cz, half, minD, put) {
  const pts = [];
  for (let k = 0; k < n * 6 && pts.length < n; k++) {
    const x = cx + (r() * 2 - 1) * half, z = cz + (r() * 2 - 1) * half;
    if (pts.every(([a, b]) => Math.hypot(a - x, b - z) > minD)) { pts.push([x, z]); put(x, z); }
  }
}

/* ---------- Bebauung entlang der Straßen ----------
 * Grundstücke werden an beiden Seiten jeder Straße aufgereiht und zur Straße gedreht; jedes Haus wird lokal
 * gebaut (Front nach +z) und dann an seinen Platz gedreht. Kollisionen prüft ein Raster mit gedrehten Rechtecken. */
const obb = (x, z, ux, uz, hx, hz) => ({ x, z, ux, uz, hx, hz });
function obbHit(a, b) {
  const dx = b.x - a.x, dz = b.z - a.z;
  for (const [lx, lz] of [[a.ux, a.uz], [-a.uz, a.ux], [b.ux, b.uz], [-b.uz, b.ux]]) {
    const ra = a.hx * Math.abs(a.ux * lx + a.uz * lz) + a.hz * Math.abs(-a.uz * lx + a.ux * lz);
    const rb = b.hx * Math.abs(b.ux * lx + b.uz * lz) + b.hz * Math.abs(-b.uz * lx + b.ux * lz);
    if (Math.abs(dx * lx + dz * lz) > ra + rb) return false;
  }
  return true;
}
const obbExt = o => [Math.abs(o.ux) * o.hx + Math.abs(o.uz) * o.hz, Math.abs(o.uz) * o.hx + Math.abs(o.ux) * o.hz];
function spatial(cell = 1) {
  const m = new Map();
  const cells = (o, f) => { const [ex, ez] = obbExt(o); for (let i = Math.floor((o.x - ex) / cell); i <= Math.floor((o.x + ex) / cell); i++) for (let j = Math.floor((o.z - ez) / cell); j <= Math.floor((o.z + ez) / cell); j++) f(i + ',' + j); };
  return {
    add(o) { cells(o, k => { if (!m.has(k)) m.set(k, []); m.get(k).push(o); }); },
    hits(o) { let hit = false; cells(o, k => { if (!hit) for (const q of m.get(k) || []) if (obbHit(o, q)) { hit = q; break; } }); return hit; },
  };
}
/** Teile, Palmen und Bäume aus lokalem Bau (Front nach +z) gedreht an (X, Z) übernehmen */
function placeLocal(city, loc, X, Z, phi) {
  const c = Math.cos(phi), s = Math.sin(phi), tx = (x, z) => [X + x * c + z * s, Z - x * s + z * c];
  for (const p of loc.parts) { const q = p.slice(); [q[1], q[3]] = tx(p[1], p[3]); q[8] = (p[8] || 0) + phi; city.parts.push(q); }
  for (const p of loc.palms) { const q = p.slice(); [q[0], q[1]] = tx(p[0], p[1]); city.palms.push(q); }
  for (const p of loc.trees) { const q = p.slice(); [q[0], q[1]] = tx(p[0], p[1]); city.trees.push(q); }
}

/** Kräftiger Wohnturm wie in Downtown/Brickell (breite Grundfläche, höchstens etwa viermal so hoch wie breit) */
function resTower(P, fw, fd, H, r) {
  // Sockel mit Läden und Parkdecks über das ganze Grundstück, darauf der Turm
  const pod = r() < 0.65, tw = pod ? fw * (0.7 + r() * 0.12) : fw * 0.92, td = pod ? fd * (0.62 + r() * 0.12) : fd * 0.88;
  let y0 = B0;
  if (pod) {
    P.push(['sf', 0, B0, 0, fw, FLOOR, fd, '#eef1f4'], ['hw', 0, B0 + FLOOR, 0, fw, FLOOR * 2, fd, '#e7e5e0']);
    flatRoof(P, 0, B0 + FLOOR * 3, 0, fw, fd, r, '#ffffff', false);
    if (r() < 0.6) P.push(['bx', fw * 0.3, B0 + FLOOR * 3 + 0.02, -fd * 0.3, fw * 0.24, 0.012, fd * 0.2, '#5fd4e6']); // Pool auf dem Sockel
    y0 = B0 + FLOOR * 3 + 0.02;
  } else { P.push(['sf', 0, B0, 0, tw, FLOOR, td, '#eef1f4']); band(P, 0, B0 + FLOOR, 0, tw, td, '#ffffff', 0.04, 0.08); y0 = B0 + FLOOR + 0.04; }
  const body = Math.max(FLOOR * 4, Math.round((H - (y0 - B0)) / FLOOR) * FLOOR), top = y0 + body, st = r(), z0 = pod ? -fd * 0.08 : 0;
  if (st < 0.45) { // weißer Wohnturm mit umlaufenden Balkonbändern und Glasstreifen
    const wall = pick(r, WHITE);
    P.push(['tw', 0, y0, z0, tw, body, td, wall]);
    for (let k = 1; k < body / FLOOR; k++) band(P, 0, y0 + k * FLOOR - 0.012, z0, tw, td, '#ffffff', 0.026, 0.06);
    P.push(['gt', -tw * 0.18, y0, z0 + td / 2 + 0.005, tw * 0.3, body, 0.02, '#ffffff'], ['gt', tw / 2 + 0.005, y0, z0 + td * 0.1, 0.02, body, td * 0.34, '#ffffff']);
    if (r() < 0.5) { // abgerundete Ecke
      const d = Math.min(tw, td) * 0.5;
      P.push(['ct', tw / 2 - d / 2, y0, z0 + td / 2 - d / 2, d, body + 0.05, d, '#ffffff']);
    }
  } else if (st < 0.78) { // türkises Glas mit weißen Kanten und Bändern
    P.push(['gt', 0, y0, z0, tw, body, td, '#ffffff']);
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) P.push(['bx', sx * (tw / 2 - 0.025), y0, z0 + sz * (td / 2 - 0.025), 0.07, body, 0.07, '#ffffff']);
    for (let k = 5; k < body / FLOOR; k += 5) band(P, 0, y0 + k * FLOOR - 0.015, z0, tw, td, '#ffffff', 0.035, 0.03);
  } else { // ovaler Glasturm mit weißen Ringen
    const d = Math.min(tw, td) * 1.02;
    P.push(['ct', 0, y0, z0, tw, body, d, '#ffffff']);
    for (let k = 4; k < body / FLOOR; k += 4) P.push(['cy', 0, y0 + k * FLOOR - 0.015, z0, tw * 1.04, 0.03, d * 1.04, '#ffffff']);
    P.push(['cy', 0, top, z0, tw * 1.05, 0.07, d * 1.05, '#ffffff'], ['cy', 0, top + 0.07, z0, tw * 0.55, 0.16, d * 0.55, '#e5e7eb']);
    return;
  }
  flatRoof(P, 0, top, z0, tw, td, r, '#ffffff');
  if (r() < 0.5) P.push(['bx', 0, top + 0.025, z0, tw * 0.55, 0.24, td * 0.55, '#f8fafc'], ['bx', 0, top + 0.265, z0, tw * 0.6, 0.035, td * 0.6, '#ffffff']); // Krone
  else P.push(['bx', 0, top + 0.025, z0, tw * 0.36, 0.16, td * 0.36, '#dfe3e8']);
}
/** Villa in Coral Gables: Walmdach, Anbau, Pool und große Bäume (Front nach +z) */
function villa(L, fw, fd, r) {
  const wall = pick(r, VILLA), roof = pick(r, TERRA), m = r() < 0.5 ? 1 : -1;
  house(L.parts, -0.12 * m * fw, fd * 0.12, fw * 0.62, fd * 0.5, 0.4 + r() * 0.08, wall, roof, 'hip', false, r);
  if (r() < 0.7) house(L.parts, fw * 0.24 * m, -fd * 0.04, fw * 0.3, fd * 0.42, 0.34, wall, roof, 'hip', false, r);
  if (r() < 0.6) L.parts.push(['bx', -fw * 0.25 * m, B0, -fd * 0.33, fw * 0.3, 0.085, fd * 0.2, '#4fd1e8']);
  tree(L.trees, fw * 0.38 * m, -fd * 0.36, r, 0.2 + r() * 0.06);
  r() < 0.5 ? palm(L.palms, -fw * 0.42 * m, fd * 0.4, r) : tree(L.trees, -fw * 0.42 * m, fd * 0.38, r, 0.17);
}
/** Einfamilienhaus vorn, Garten hinten (Grove und Vorstadt) */
function home(L, fw, fd, r, grove) {
  const hd = Math.min(fd * 0.55, 0.42 + r() * 0.08), hw = Math.min(fw - 0.08, 0.38 + r() * 0.14);
  const kinds = grove ? ['gab', 'gab', 'hip'] : ['gab', 'gab', 'hip', 'flat'];
  house(L.parts, (r() - 0.5) * (fw - hw) * 0.6, fd / 2 - hd / 2 - 0.04, hw, hd, 0.26 + r() * 0.12, pick(r, HOUSE), pick(r, ROOF), pick(r, kinds), r() < 0.5, r);
  const gz = -fd / 2 + 0.17, g = r();
  if (g < (grove ? 0.6 : 0.42)) tree(L.trees, (r() - 0.5) * fw * 0.5, gz, r, 0.16 + r() * 0.08);
  else if (g < (grove ? 0.92 : 0.66)) palm(L.palms, (r() - 0.5) * fw * 0.5, gz, r, 0.7 + r() * 0.3);
  else L.parts.push(['bx', 0, B0, gz, Math.min(0.3, fw * 0.5), 0.085, 0.2, '#4fd1e8']);
  if (grove && r() < 0.5) tree(L.trees, fw * 0.4 * (r() < 0.5 ? 1 : -1), fd * 0.32, r, 0.15 + r() * 0.07);
}
// Grundstücksgrößen je Bebauung (Breite an der Straße, Tiefe) und Abstand untereinander (Welteinheiten)
const LOTS = {
  downtown: { sizes: [[1.35, 1.25], [1.15, 1.05], [0.95, 0.9]], gap: 0.12, park: 0.05 },
  midrise: { sizes: [[0.95, 0.8], [0.75, 0.7], [0.6, 0.6]], gap: 0.08, park: 0.06 },
  havana: { sizes: [[0.56, 0.62], [0.46, 0.55], [0.4, 0.45]], gap: 0.03, park: 0.05 },
  gables: { sizes: [[1.0, 0.92], [0.85, 0.8], [0.7, 0.7]], gap: 0.12, park: 0.08 },
  suburb: { sizes: [[0.62, 0.78], [0.52, 0.66], [0.46, 0.56]], gap: 0.1, park: 0.06 },
  grove: { sizes: [[0.62, 0.8], [0.52, 0.66], [0.46, 0.56]], gap: 0.16, park: 0.08 },
  industry: { sizes: [[1.4, 1.1], [1.1, 1.0], [0.9, 0.9]], gap: 0.12, park: 0.02 },
  strip: { sizes: [[0.8, 0.62], [0.62, 0.56], [0.5, 0.5]], gap: 0.06, park: 0.03 },
};
const CORES = [[228, 118], [240, 154]];
function buildLot(L, style, fw, fd, r, X, Z, major) {
  const face = [0, 1];
  if (style === 'downtown') {
    const mx = X * S + 200, my = Z * S + 150, dd = Math.min(...CORES.map(([a, b]) => Math.hypot(mx - a, my - b)));
    let hMax = 1.5 + 3.1 * Math.max(0, 1 - dd / 40);
    if (mx > 212 && mx < 252 && my > 84 && my < 100) hMax = Math.min(hMax, 2.4); // Blick auf die Police Station freihalten
    const H = Math.min(hMax * (0.6 + r() * 0.4), 3.3 * Math.min(fw, fd));
    if (H < 1.6) r() < 0.6 ? apartment(L.parts, 0, 0, fw, fd, r, face, 6) : shop(L.parts, 0, 0, fw, fd, r, face);
    else if (r() < 0.25) tower(L.parts, 0, 0, fw * 0.9, fd * 0.85, H, r);
    else resTower(L.parts, fw, fd, H, r);
  } else if (style === 'midrise') r() < 0.62 ? apartment(L.parts, 0, 0, fw, fd, r, face, 6) : shop(L.parts, 0, 0, fw, fd, r, face);
  else if (style === 'havana') r() < 0.75 ? shop(L.parts, 0, 0, fw, fd, r, face, HAVANA) : apartment(L.parts, 0, 0, fw, fd, r, face, 3);
  else if (style === 'strip') r() < 0.7 ? shop(L.parts, 0, 0, fw, fd, r, face, r() < 0.4 ? HAVANA : WALL) : apartment(L.parts, 0, 0, fw, fd, r, face, 3);
  else if (style === 'gables') villa(L, fw, fd, r);
  else if (style === 'industry') industrial(L.parts, 0, 0, Math.min(fw, fd), r, L.trees);
  else home(L, fw, fd, r, style === 'grove');
}

/* ---------- Miami Beach ---------- */
const lerpEdge = (pts, y) => { for (let i = 0; i < pts.length - 1; i++) { const [x1, y1] = pts[i], [x2, y2] = pts[i + 1]; if (y >= y1 && y <= y2) return x1 + (x2 - x1) * (y - y1) / (y2 - y1); } return pts[pts.length - 1][0]; };
const BEACH_W = [[331, -112], [334, -60], [334, -40], [338, 20], [346, 80], [352, 130], [346, 196]];
const BEACH_E = [[351, -112], [354, -60], [352, -40], [358, 30], [366, 90], [366, 150], [356, 204]];
export const beachAt = (y, f) => { const a = lerpEdge(BEACH_W, y), b = lerpEdge(BEACH_E, y); return a + (b - a) * f; };

const GLADE_LINES = [...channelLines().map(c => [c, 3.2]), ...TRAILS.map(t => [outline(t.pts, 8), 3])];
let CACHE;
/** Baut den ganzen Stadtplan einmal (deterministisch) */
export function buildCity() {
  if (CACHE) return CACHE;
  const parts = [], palms = [], trees = [], streets = [], parks = [], mangroves = [], walks = [], joints = [];
  const city = { parts, palms, trees };
  const edges = roadNet().edges.slice();
  const roads = spatial(1), lots = spatial(1), lanes = spatial(1);

  // Straßen: Segmente, runde Gelenke an jedem Knick (keine Lücken in Kurven und Kreuzungen) und Gehwege darunter
  const WALK = 0.12;
  const minorE = edges.filter(e => !e.major), majorE = edges.filter(e => e.major);
  const addRoad = e => {
    const P = e.pts.map(([x, y]) => w(x, y)), hw = e.wd / S / 2;
    for (let k = 0; k < P.length - 1; k++) {
      const [a, b] = P[k], [c, d] = P[k + 1], len = Math.hypot(c - a, d - b); if (len < 1e-4) continue;
      const ux = (c - a) / len, uz = (d - b) / len;
      streets.push([(a + c) / 2, (b + d) / 2, len, hw * 2, Math.atan2(uz, ux)]);
      walks.push([(a + c) / 2, (b + d) / 2, len, hw * 2 + WALK * 2, Math.atan2(uz, ux)]);
      roads.add(obb((a + c) / 2, (b + d) / 2, ux, uz, len / 2 + hw * 0.6, hw + WALK + 0.02));
      lanes.add(obb((a + c) / 2, (b + d) / 2, ux, uz, len / 2 + hw, hw + 0.02));
    }
    P.forEach(([x, z]) => { joints.push([x, z, hw, e.major ? 1 : 0]); walks.push([x, z, 0, hw * 2 + WALK * 2, 0, 1]); });
  };
  minorE.forEach(addRoad);
  const minor = streets.length;
  majorE.forEach(addRoad);
  // Brücken (der Teil über Land) blockieren ebenfalls
  for (const b of BRIDGES) { const [x1, z1] = w(...b.from), [x2, z2] = w(...b.to), L = Math.hypot(x2 - x1, z2 - z1); roads.add(obb((x1 + x2) / 2, (z1 + z2) / 2, (x2 - x1) / L, (z2 - z1) / L, L / 2, 0.3)); }
  for (const k of KEEP) { const [a, b] = w(k[0], k[1]), [c, d] = w(k[2], k[3]); lots.add(obb((a + c) / 2, (b + d) / 2, 1, 0, (c - a) / 2 + 0.04, (d - b) / 2 + 0.04)); }

  // Grundstücke an beiden Straßenseiten: Hauptstraßen zuerst (große Häuser an den Achsen)
  const styleAt = (x, y, major) => { const s = patchOf(x, y).style; return major && (s === 'suburb' || s === 'grove') ? 'strip' : s; };
  const free = o => {
    if (roads.hits(o) || lots.hits(o)) return false;
    const vx = -o.uz, vz = o.ux;
    for (const [sx, sz] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const x = o.x + o.ux * o.hx * sx + vx * o.hz * sz, z = o.z + o.uz * o.hx * sx + vz * o.hz * sz;
      if (!urban(x * S + 200, z * S + 150, 0.4)) return false;
    }
    return true;
  };
  let seed = 1;
  for (const e of [...majorE, ...minorE]) {
    if (e.ring) continue;
    const P = e.pts.map(([x, y]) => w(x, y)), hw = e.wd / S / 2;
    const cum = [0]; for (let k = 1; k < P.length; k++) cum.push(cum[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]));
    const L = cum[cum.length - 1];
    const at = t => { let k = 1; while (k < P.length - 1 && cum[k] < t) k++; const [a, b] = P[k - 1], [c, d] = P[k], l = cum[k] - cum[k - 1] || 1e-6, f = (t - cum[k - 1]) / l; return [a + (c - a) * f, b + (d - b) * f, (c - a) / l, (d - b) / l]; };
    for (const side of [-1, 1]) {
      let t = 0.1;
      while (t < L - 0.3) {
        const [px, pz] = at(t), mid = at(Math.min(L, t + 0.3)), ux = mid[2], uz = mid[3], nx = -uz * side, nz = ux * side;
        const style = styleAt(px * S + 200, pz * S + 150, e.major), cfg = LOTS[style], r = rng(seed++ * 7919 + 13);
        let placed = false;
        for (const [fw0, fd1] of [...cfg.sizes, ...(style === 'gables' || style === 'industry' ? [] : [[0.5, 0.48], [0.42, 0.42]])].flatMap(([a, b]) => [[a, b * 1.25], [a, b], [a, b * 0.8], [a, b * 0.64]])) {
          const fw = fw0 * (0.92 + r() * 0.16), fd = Math.max(fd1, 0.42) * (0.95 + r() * 0.1);
          if (t + fw > L + 0.2) continue;
          const [qx, qz] = at(Math.min(L, t + fw / 2)), off = hw + WALK + 0.03 + fd / 2;
          const o = obb(qx + nx * off, qz + nz * off, ux, uz, fw / 2, fd / 2);
          if (!free(o)) continue;
          lots.add(obb(o.x, o.z, ux, uz, fw / 2 + cfg.gap / 2, fd / 2 + 0.02));
          const phi = Math.atan2(-nx, -nz), L2 = { parts: [], palms: [], trees: [] };
          if (r() < cfg.park) { // kleiner Park mit Bäumen und Brunnen
            parks.push([o.x, o.z, fw, fd, -Math.atan2(uz, ux)]);
            const palmy = style === 'downtown' || style === 'havana' || style === 'midrise' ? 0.7 : 0.3;
            scatter(r, 3 + Math.floor(fw * fd * 4), 0, 0, Math.min(fw, fd) / 2 - 0.12, 0.3, (x, z) => (r() < palmy ? palm(L2.palms, x, z, r) : tree(L2.trees, x, z, r, 0.15 + r() * 0.1)));
            if (fw * fd > 0.5 && r() < 0.6) L2.parts.push(['bx', 0, B0, 0, 0.22, 0.12, 0.22, '#e5e7eb'], ['bx', 0, B0 + 0.12, 0, 0.12, 0.1, 0.12, '#7dd3fc']);
          } else buildLot(L2, style, fw, fd, r, o.x, o.z, e.major);
          placeLocal(city, L2, o.x, o.z, phi);
          t += fw + cfg.gap; placed = true; break;
        }
        if (!placed) t += 0.15;
      }
    }
  }

  // Alleebäume: Palmen an den Prachtstraßen, Laubbäume in Wohnstraßen (auf dem Gehweg, nicht auf Fahrbahn oder Grundstück)
  {
    const r = rng(4242);
    for (const e of edges) {
      if (e.ring) continue;
      const P = e.pts.map(([x, y]) => w(x, y)), hw = e.wd / S / 2;
      const st = patchOf(...e.pts[0]).style;
      const palmsRow = e.major ? (st === 'downtown' || st === 'midrise' || st === 'havana') : st === 'havana';
      const leafy = !e.major && (st === 'gables' || st === 'grove' || st === 'suburb');
      const coral = e.major && (st === 'gables' || st === 'suburb' || st === 'grove' || st === 'strip');
      if (!palmsRow && !leafy && !coral) continue;
      const step = leafy ? (st === 'suburb' ? 1.1 : 0.6) : 0.75;
      for (let k = 0; k < P.length - 1; k++) {
        const [a, b] = P[k], [c, d] = P[k + 1], len = Math.hypot(c - a, d - b); if (len < 0.3) continue;
        const ux = (c - a) / len, uz = (d - b) / len;
        for (let t = 0.35 + r() * 0.2; t < len - 0.35; t += step) for (const sd of [-1, 1]) {
          const off = hw + WALK * 0.55, x = a + ux * t - uz * off * sd, z = b + uz * t + ux * off * sd;
          const pt = obb(x, z, 1, 0, 0.04, 0.04);
          if (lots.hits(pt) || !urban(x * S + 200, z * S + 150, 0.3)) continue;
          // nicht auf einer anderen Fahrbahn (eigene Straße liegt genau daneben)
          if (lanes.hits(pt)) continue;
          if (palmsRow || (coral && r() < 0.6)) palm(palms, x, z, r, 0.85 + r() * 0.35); else tree(trees, x, z, r, 0.15 + r() * 0.07);
        }
      }
    }
  }

  // Besondere Orte: Palmen rund um Wohnung, Ritas Haus, Domino-Park und Freedom Tower
  {
    const rr = rng(400);
    const [HX, HZ] = reservedCenter('home');
    for (const [ox, oz, h] of [[1.08, 0.1, 1.25], [1.08, 0.75, 1.35], [1.05, 1.4, 1.2], [0.62, 1.05, 1.1], [-0.55, 0.15, 1.0], [-0.95, -0.7, 1.15], [0.75, -1.45, 1.3], [-0.25, 0.85, 0.9]]) palm(palms, HX + ox, HZ + oz, rr, h);
    const spots = { freundin: [[0.02, 0.5], [0.36, 0.58], [-0.55, -0.52], [0.5, -0.5]], domino: [[-0.55, 0.5], [0.58, -0.35]], freedom: [[0.55, 0.55], [-0.55, 0.55]] };
    for (const k of Object.keys(spots)) { const [X, Z] = reservedCenter(k); for (const [ox, oz] of spots[k]) palm(palms, X + ox, Z + oz, rr, 0.8 + rr() * 0.3); }
  }
  // Promenade: Palmen an der Uferkante der Stadt
  {
    const r = rng(77), P = polys();
    let last = null;
    for (const [mx, my] of P.main) {
      if (mx < 180 || my < -80 || my > 330 || (last && Math.hypot(mx - last[0], my - last[1]) < 4.5)) continue;
      // ein Stück landeinwärts
      let ix = 0, iy = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (inMain(mx + dx * 2.5, my + dy * 2.5)) { ix += dx; iy += dy; }
      const l = Math.hypot(ix, iy) || 1, x = mx + ix / l * 2.3, y = my + iy / l * 2.3;
      if (!urban(x, y, 1.2) || KEEP.some(q => inRect(q, x, y, 1))) continue;
      const [wx, wz] = w(x, y), pt = obb(wx, wz, 1, 0, 0.05, 0.05);
      if (lots.hits(pt) || roads.hits(pt)) continue;
      palm(palms, wx, wz, r, 0.85 + r() * 0.4); last = [mx, my];
    }
  }

  // Inseln in der Bucht: Villen mit Pool, Palmen, Golfgrün auf Fisher Island
  {
    const r = rng(121), P = polys();
    ISLANDS.forEach((isl, n) => {
      const poly = P.islands[n];
      if (isl.id === 'bkey') { // wenige kräftige weiße Wohntürme, dazwischen Palmen
        for (const [mx, my, h, ang] of [[272, 134, 3.4, 0.3], [283, 135, 3.9, -0.2], [279, 145, 2.9, 0.5], [270, 145, 2.4, 0.1]]) {
          const [x, z] = w(mx, my), L = { parts: [], palms: [], trees: [] }; resTower(L.parts, 1.05, 0.95, h, r); placeLocal(city, L, x, z, ang);
        }
        for (const [mx, my] of [[266, 132], [275, 127], [290, 135], [289, 143], [284, 151], [266, 140], [273, 151]]) { const [x, z] = w(mx, my); palm(palms, x, z, r, 0.8 + r() * 0.3); }
        return;
      }
      for (let my = -10; my <= 200; my += 4.2) for (let mx = 260; mx <= 340; mx += 4.6) {
        if (!ring(mx, my, 2.4).every(([a, b]) => inPoly(poly, a, b))) continue;
        if (isl.id.startsWith('ven') && Math.abs(my - 42) < 4.2) { if (r() < 0.5) { const [x, z] = w(mx, my + (my < 42 ? -2.6 : 2.6)); palm(palms, x, z, r, 0.7 + r() * 0.3); } continue; }
        const [x, z] = w(mx, my);
        if (isl.id === 'fisher' && Math.hypot(mx - 314, my - 167) < 7) { if (r() < 0.25) tree(trees, x, z, r, 0.2); continue; }
        if (r() < 0.62) {
          const fw = 0.34 + r() * 0.14, fd = 0.3 + r() * 0.12;
          house(parts, x, z, fw, fd, 0.24 + r() * 0.16, pick(r, VILLA.concat(['#ffffff', '#fdf2e9'])), pick(r, TERRA.concat(['#f1f5f9'])), r() < 0.5 ? 'hip' : 'flat', r() < 0.5);
          if (r() < 0.6) parts.push(['bx', x + (r() < 0.5 ? 0.24 : -0.24), B0 + 0.02, z + 0.18, 0.16, 0.04, 0.12, '#4fd1e8']);
        } else palm(palms, x, z, r, 0.8 + r() * 0.4);
      }
      if (isl.id === 'fisher') { const [x, z] = w(314, 167); parks.push([x, z, 1.5]); }
    });
  }

  // Hauptwache: Vorplatz
  {
    const [x0, y0, x1, y1] = PLAZA_GROUND;
    const [a, b] = w(x0, y0), [c, d] = w(x1, y1);
    parts.push(['bx', (a + c) / 2, B0, (b + d) / 2, c - a, 0.075, d - b, '#d6d0e0']);
    const r = rng(5);
    for (const [px, py] of [[224, 60], [224, 70], [224, 80], [246, 59]]) { const [x, z] = w(px, py); palm(palms, x, z, r, 0.9); }
  }

  // Miami Beach: Uferstraße, Art-déco-Hotels, Palmenstrand
  {
    const r = rng(51);
    for (let y = -92; y < 192; y += 8) { const e = { pts: [[beachAt(y, 0.14), y], [beachAt(y + 8, 0.14), y + 8]], wd: 2.2, major: true }; addRoad(e); edges.push(e); }
    { const e = { pts: [[303, 243], [318, 238], [327, 242]], wd: 2.2, major: false }; addRoad(e); edges.push(e); } // Straße auf Key Biscayne bis kurz vor den Leuchtturm
    for (let y = -76; y < 186; y += 12) {
      const W = beachAt(y, 1) - beachAt(y, 0);
      const fw = Math.min(11, 0.3 * W) / S, fd = (6.5 + r() * 2.5) / S, H = 0.7 + r() * 1.3;
      const [x, z] = w(beachAt(y, 0.45), y), col = pick(r, PASTEL);
      parts.push(['hw', x, B0, z, fw, H, fd, col]); flatRoof(parts, x, B0 + H, z, fw, fd, r, '#ffffff');
      for (let k = 1; k < H / 0.3 - 0.5; k++) band(parts, x, B0 + k * 0.3 - 0.012, z, fw, fd, '#ffffff', 0.022);
      if (r() < 0.45) { parts.push(['hw', x + fw * 0.12, B0 + H + 0.08, z, fw * 0.6, 0.36, fd * 0.7, col]); flatRoof(parts, x + fw * 0.12, B0 + H + 0.44, z, fw * 0.6, fd * 0.7, r, '#ffffff'); }
      if (r() < 0.5) for (const s of [-1, 1]) parts.push(['bx', x - fw / 2 - 0.08, B0 + 0.32, z + s * fd * 0.3, 0.12, 0.03, 0.14, pick(r, AWNING)]); // Vordächer
      parts.push(['bx', x - fw / 2 - 0.02, B0, z, 0.06, H + 0.3, 0.2, '#ffffff']); // Mittelfinne zur Straße
      parts.push(['neon', x, B0 + H - 0.1, z, fw + 0.05, 0.06, fd + 0.05, NEON[Math.abs(Math.floor(y / 12)) % 2]]);
    }
    for (let y = -80; y < 190; y += 5) { const yy = y + r() * 2; const [x, z] = w(beachAt(yy, 0.8 + r() * 0.06), yy); palm(palms, x, z, r, 1 + r() * 0.5); }
  }

  // Key Biscayne: Palmenwald ohne den Leuchtturm
  {
    const r = rng(81), P = polys();
    scatter(r, 34, ...w(322, 248), 2.7, 0.4, (x, z) => {
      const mx = x * S + 200, my = z * S + 150;
      const nearRoad = [[303, 243, 318, 238], [318, 238, 327, 242]].some(([a, b, c, d]) => { const t = Math.max(0, Math.min(1, ((mx - a) * (c - a) + (my - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2))); return Math.hypot(mx - a - t * (c - a), my - b - t * (d - b)) < 4; });
      if (!nearRoad && inPoly(P.key, mx, my) && ring(mx, my, 3).every(([a, b]) => inPoly(P.key, a, b)) && !inRect(KEEP[2], mx, my) && Math.hypot(mx - TRACK[0], my - TRACK[1]) > 9.5 && Math.hypot(mx - CLINIC[0], my - CLINIC[1]) > 6) (r() < 0.75 ? palm(palms, x, z, r, 0.9 + r() * 0.4) : tree(trees, x, z, r, 0.2));
    });
  }

  // Everglades: Mangrovensaum an der Küste (West- und Südufer) und Sabalpalmen
  {
    const r = rng(91), P = polys();
    const coastal = P.main.filter(([x]) => x < 175);
    for (let k = 0; k < 2600; k++) {
      const x = -80 + r() * 260, y = -110 + r() * 470;
      if (!inMain(x, y) || (x > 100 && !inGlades(x, y)) || Math.hypot(x - HUT[0], y - HUT[1] - 4) < 9) continue;
      if (P.lakes.some(l => inPoly(l, x, y)) || GLADE_LINES.some(([line, d]) => distLine(line, x, y) < d)) continue;
      const dc = distLine(coastal, x, y); if (dc < 1.6) continue;
      const [wx, wz] = w(x, y);
      if (dc < 9) { if (r() < 0.8) mangroves.push([wx, wz, 0.24 + r() * 0.22, pick(r, MANGROVE), r() * Math.PI]); }
      else if (inGlades(x, y) && r() < 0.035) palm(palms, wx, wz, r, 0.55 + r() * 0.35); // einzelne Sabalpalmen
    }
  }

  // Markisen und Vordächer, die über eine Fahrbahn ragen würden, entfallen
  const overStreet = (x, z, hx, hz) => lanes.hits(obb(x, z, 1, 0, hx, hz));
  for (let k = parts.length - 1; k >= 0; k--) {
    const p = parts[k]; if (p[0] !== 'aw') continue;
    const a = p[8] || 0;
    if (lanes.hits(obb(p[1], p[3], Math.cos(a), -Math.sin(a), p[4] / 2, p[6] / 2))) parts.splice(k, 1);
  }
  const flora = gladesFlora(parts, overStreet, palms);
  // Bodendetails im Low-Poly-Stil: Grasbüschel, Felsen und runde Büsche auf freien Wiesen der Stadt
  const tufts = [], rocks = [], bushes = [];
  {
    const r = rng(9090);
    for (let k = 0; k < 70000 && tufts.length < 9000; k++) {
      const mx = 104 + r() * 150, my = -84 + r() * 410;
      if (!urban(mx, my, 0.6) || KEEP.some(q => inRect(q, mx, my, 0.3))) continue;
      const [x, z] = w(mx, my), pt = obb(x, z, 1, 0, 0.05, 0.05);
      if (lots.hits(pt) || roads.hits(pt)) continue;
      const q = r();
      if (q < 0.012) rocks.push([x, z, 0.05 + r() * 0.09, r() * Math.PI * 2, pick(r, ['#8d8a93', '#7f7c86', '#9b97a0', '#87837c'])]);
      else if (q < 0.06) bushes.push([x, z, 0.07 + r() * 0.07, pick(r, ['#4f7d34', '#5b8a3a', '#46702f', '#628f3e'])]);
      else tufts.push([x, z, 0.05 + r() * 0.05, r() * Math.PI * 2]);
    }
  }
  CACHE = { parts, palms, trees, streets, minor, parks, mangroves, walks, joints, edges, flora, tufts, rocks, bushes };
  return CACHE;
}

/* ---------- Everglades-Pflanzen (nach den Lebensräumen des Nationalparks) ----------
 * Sawgrass-Prärie, Zypressen-Dome (Sumpfzypressen, oft mit Teich in der Mitte), Baum-Inseln/Hammocks
 * (Lebenseichen mit Spanischem Moos, Gumbo-Limbo, Sabalpalmen), Kiefern-Felsland (Slash Pines mit
 * Sägepalmen) als Übergang zur Stadt, Pickerelweed und Seerosen am Wasser, Silberreiher. */
function blob(cx, cy, r, seed) {
  return loop(Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2, f = 1 + 0.22 * Math.sin(3 * a + seed) + 0.1 * Math.sin(5 * a + seed * 1.7); return [cx + Math.cos(a) * r * f, cy + Math.sin(a) * r * f * 0.85]; }), 5);
}
function gladesFlora(parts, overStreet, palms) {
  const P = polys(), r = rng(123), lines = channelLines();
  const trails = TRAILS.map(t => outline(t.pts, 8));
  const coastal = P.main.filter(([x]) => x < 175);
  // grobes Raster: liegt die Zelle auf Festland in den Everglades und weit genug von der Küste (Mangrovensaum)?
  const CELL = 3, X0 = -84, Y0 = -112, NX = 76, NY = 160, grid = new Uint8Array(NX * NY);
  for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) {
    const x = X0 + (i + 0.5) * CELL, y = Y0 + (j + 0.5) * CELL;
    if (!inMain(x, y)) continue;
    grid[i * NY + j] = distLine(coastal, x, y) > 10 ? (inGlades(x, y) ? 2 : 1) : 0;
  }
  const at = (x, y) => { const i = Math.floor((x - X0) / CELL), j = Math.floor((y - Y0) / CELL); return i < 0 || j < 0 || i >= NX || j >= NY ? 0 : grid[i * NY + j]; };
  const ponds = [];
  const wet = (x, y, m) => P.lakes.some(l => inPoly(l, x, y)) || ponds.some(p => inPoly(p, x, y)) || lines.some(c => distLine(c, x, y) < 2.4 + m);
  const busy = (x, y, m) => wet(x, y, m) || trails.some(l => distLine(l, x, y) < 2.2 + m) || Math.hypot(x - HUT[0], y - HUT[1] - 4) < 9;
  const open = (x, y, m = 0) => at(x, y) === 2 && !busy(x, y, m);
  const centers = [], far = (x, y, d) => centers.every(([a, b]) => Math.hypot(a - x, b - y) > d);

  // Zypressen-Dome
  const cypress = [];
  for (let k = 0; k < 400 && centers.length < 9; k++) {
    const x = -50 + r() * 140, y = -80 + r() * 400;
    if (!open(x, y, 6) || !far(x, y, 24)) continue;
    centers.push([x, y]); const R = 6 + r() * 3, pond = r() < 0.55;
    if (pond) ponds.push(blob(x, y, 2.2 + r(), r() * 6));
    for (let n = 0; n < 26; n++) {
      const a = r() * Math.PI * 2, d = R * Math.sqrt(r()); if (pond && d < 3.4) continue;
      const tx = x + Math.cos(a) * d, ty = y + Math.sin(a) * d * 0.85; if (at(tx, ty) !== 2 || busy(tx, ty, 0.5)) continue;
      const [wx, wz] = w(tx, ty); cypress.push([wx, wz, (1.55 - 0.7 * d / R) * (0.85 + r() * 0.3), pick(r, ['#7c9f4f', '#6f9447', '#87a95a', '#6a8f4a'])]);
    }
  }
  // Baum-Inseln (Hammocks): tropfenförmig, in Fließrichtung (Nord nach Süd) gestreckt
  const oaks = [], shrubs = [];
  for (let k = 0; k < 500 && centers.length < 20; k++) {
    const x = -50 + r() * 145, y = -80 + r() * 400;
    if (!open(x, y, 5) || !far(x, y, 20)) continue;
    centers.push([x, y]); const rx = 4 + r() * 3, ry = 8 + r() * 6;
    for (let n = 0; n < 34; n++) {
      const t = r(), a = r() * Math.PI * 2, d = Math.sqrt(r());
      const ty = y - ry * 0.4 + t * ry * 1.4, wid = rx * (t < 0.3 ? 1 : 1 - (t - 0.3) * 1.1); // Tropfen: rund im Norden, spitz im Süden
      const tx = x + Math.cos(a) * wid * d; if (at(tx, ty) !== 2 || busy(tx, ty, 0.3)) continue;
      const [wx, wz] = w(tx, ty), edge = d > 0.8;
      if (edge) { shrubs.push([wx, wz, 0.1 + r() * 0.08, pick(r, ['#4f7d3a', '#5d8a40', '#456f35'])]); continue; }
      const q = r();
      if (q < 0.22) palm(palms, wx, wz, r, 0.6 + r() * 0.4); // Sabalpalme
      else oaks.push([wx, wz, 0.24 + r() * 0.16, q < 0.42 ? 'gumbo' : 'oak', r() * Math.PI * 2]);
    }
  }
  // Kiefern-Felsland mit Sägepalmen: Übergang zwischen Stadt und Everglades
  const KEEPR = KEEP;
  const pines = [], palmetto = [];
  const solids = parts.filter(p => ['tw', 'gl', 'gt', 'ct', 'sf', 'hw', 'tc', 'iw', 'cy', 'bx'].includes(p[0]) && p[2] <= B0 + 0.04).map(p => [p[1], p[3], p[4] / 2 + 0.2, p[6] / 2 + 0.2, p[8] || 0]);
  const clearCity = (x, y) => {
    if (!inMain(x, y) || wet(x, y, 0.5) || trails.some(l => distLine(l, x, y) < 2.4) || KEEPR.some(k => inRect(k, x, y))) return false;
    const [wx, wz] = w(x, y);
    if (overStreet(wx, wz, 0.14, 0.14)) return false;
    return !solids.some(sd => Math.abs(sd[0] - wx) < 2 && Math.abs(sd[1] - wz) < 2 && inSolid(sd, wx, wz));
  };
  for (let k = 0; k < 2600; k++) {
    const y = -100 + r() * 440, e = gladesEdge(y), x = e - 26 + r() * 46, d = x - e; // d < 0: Everglades, d > 0: Stadtseite
    const dens = d < -14 ? 0.3 : d < 4 ? 0.75 : 0.75 * (1 - (d - 4) / 16);
    if (r() > dens || at(x, y) === 0 || !clearCity(x, y) || !far(x, y, 9)) continue;
    const [wx, wz] = w(x, y);
    if (r() < (d < -6 ? 0.22 : 0.1)) pines.push([wx, wz, 1.1 + r() * 0.6, r() * Math.PI * 2]);
    else palmetto.push([wx, wz, 0.7 + r() * 0.6, r() * Math.PI * 2, pick(r, ['#7f9a4f', '#93a85a', '#6e8c45'])]);
  }
  // Sawgrass-Prärie
  const grass = [];
  for (let k = 0; k < 4200 && grass.length < 6400; k++) {
    const cx = -60 + r() * 165, cy = -95 + r() * 430;
    if (!open(cx, cy, 0) || !far(cx, cy, 7)) continue;
    for (let n = 0; n < 5; n++) { const x = cx + (r() - 0.5) * 4, y = cy + (r() - 0.5) * 4; if (at(x, y) === 2) { const [a, b] = w(x, y); grass.push([a, b, 0.8 + r() * 0.9, r() < 0.35 ? '#c9b866' : r() < 0.7 ? '#a3b757' : '#86a24e']); } }
  }
  // Am Wasser: Pickerelweed, Silberreiher, Seerosen
  const pickerel = [], egrets = [], pads = [];
  const shores = [...P.lakes, ...ponds].map(l => ({ l, c: [l.reduce((s, p) => s + p[0], 0) / l.length, l.reduce((s, p) => s + p[1], 0) / l.length] }));
  shores.forEach(({ l, c }) => l.forEach(([x, y], i) => {
    const ox = x + (x - c[0]) * 0.1 + (r() - 0.5), oy = y + (y - c[1]) * 0.1 + (r() - 0.5);
    if (r() < 0.45) { const [a, b] = w(ox, oy); pickerel.push([a, b, 0.7 + r() * 0.6, r() * 6]); }
    if (r() < 0.06) { const [a, b] = w(x + (x - c[0]) * 0.02, y + (y - c[1]) * 0.02); egrets.push([a, b, r() * Math.PI * 2]); }
  }));
  lines.forEach(c => c.forEach(([x, y, h], i) => {
    if (i % 3 || h < 0.5) return; const sd = r() < 0.5 ? 1 : -1, j = Math.min(c.length - 1, i + 1), dx = c[j][0] - x, dy = c[j][1] - y, L = Math.hypot(dx, dy) || 1;
    const ox = x - dy / L * sd * (h + 1.2), oy = y + dx / L * sd * (h + 1.2);
    if (r() < 0.5) { const [a, b] = w(ox, oy); pickerel.push([a, b, 0.6 + r() * 0.5, r() * 6]); }
    if (r() < 0.08) { const [a, b] = w(x - dy / L * sd * h * 0.7, y + dx / L * sd * h * 0.7); egrets.push([a, b, r() * Math.PI * 2]); }
  }));
  P.lakes.forEach(l => {
    const xs = l.map(p => p[0]), ys = l.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), dx = Math.max(...xs) - x0, dy = Math.max(...ys) - y0;
    for (let k = 0; k < 60; k++) { const x = x0 + r() * dx, y = y0 + r() * dy; if (inPoly(l, x, y) && r() < 0.5) { const [a, b] = w(x, y); pads.push([a, b, 0.05 + r() * 0.05, r() < 0.25]); } }
  });
  return { cypress, oaks, shrubs, pines, palmetto, grass, pickerel, egrets, pads, ponds };
}

/* ---------- Fahrmodus: wo darf der Roller fahren, wo das Boot? ---------- */
/** Grundflächen aller Gebäude (Welteinheiten) für Kollisionen: [x, z, halbeBreite, halbeTiefe] */
export function buildingSolids(city) {
  const out = city.parts.filter(p => ['tw', 'gl', 'gt', 'ct', 'sf', 'hw', 'tc', 'iw', 'cy'].includes(p[0]) && p[2] <= B0 + 0.04).map(p => [p[1], p[3], p[4] / 2 + 0.03, p[6] / 2 + 0.03, p[8] || 0]);
  const [hx, hz] = w(236, 70); out.push([hx, hz, 0.84, 1.64]); // Police Station (Sockel)
  // Wahrzeichen und besondere Häuser (Welteinheiten, grob)
  const [ax, az] = reservedCenter('home');
  out.push([ax + 0.235, az + 0.25, 0.27, 1.06], [ax - 0.62, az + 1.275, 0.53, 0.25], [ax - 0.4, az - 1.25, 0.64, 0.31], [ax + 0.85, az - 1.2, 0.15, 0.11], [ax + 1.22, az, 0.06, 1.6]);
  const [fx, fz] = reservedCenter('freundin'); out.push([fx - 0.05, fz - 0.05, 0.5, 0.42]);
  const [tx, tz] = reservedCenter('freedom'); out.push([tx, tz + 0.1, 0.52, 0.47]);
  const [wx, wz] = w(...WHEEL); out.push([wx, wz, 0.36, 0.5]); // Riesenrad (Stützen)
  for (const [k, hx, hz] of [['mtower', 0.5, 0.5], ['arena', 0.62, 0.62], ['museum', 0.6, 0.45], ['vizcaya', 0.45, 0.45], ['ballpark', 1.45, 0.6]]) { const [cx, cz] = reservedCenter(k); out.push([cx, cz, hx, hz]); }
  { const [cx, cz] = reservedCenter('wynwood'); out.push([cx - 0.8, cz, 0.6, 0.5], [cx + 0.8, cz, 0.6, 0.5]); }
  for (const k of ['campus', 'skyline']) { const [cx, cz] = reservedCenter(k); out.push([cx, cz, 0.62, 0.62]); }
  const [sx, sz] = reservedCenter('stadium'); out.push([sx, sz - 0.55, 1.36, 0.14]);
  const [kx, kz] = w(...CLINIC); out.push([kx, kz, 0.36, 0.36]);
  const [gx, gz] = w(...HUT); out.push([gx, gz, 0.32, 0.28]);
  return out;
}

/** Liegt (x, z) in der (gedrehten) Grundfläche sd = [x, z, halbeBreite, halbeTiefe, drehung]? */
export const inSolid = ([a, b, hx, hz, ang = 0], x, z, m = 0) => { const dx = x - a, dz = z - b, c = Math.cos(ang), s = Math.sin(ang); return Math.abs(dx * c - dz * s) < hx + m && Math.abs(dx * s + dz * c) < hz + m; };
/** Straßenlaternen: gleichmäßig an allen Straßen, mit Mindestabstand, nicht in Kreuzungen oder Häusern */
export function lampSpots(city) {
  const solids = buildingSolids(city), spots = [], cell = new Map();
  const key = (x, z) => Math.floor(x / 1.2) + ',' + Math.floor(z / 1.2);
  const near = (x, z, d) => { const cx = Math.floor(x / 1.2), cz = Math.floor(z / 1.2); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [a, b] of cell.get((cx + i) + ',' + (cz + j)) || []) if (Math.hypot(a - x, b - z) < d) return true; return false; };
  const segs = city.streets.map(([x, z, len, wd, ang]) => ({ x, z, hl: len / 2, hw: wd / 2, c: Math.cos(ang), s: Math.sin(ang) }));
  const inStreet = (x, z) => (lgrid.get(Math.floor(x) + ',' + Math.floor(z)) || []).some(g => { const dx = x - g.x, dz = z - g.z; return Math.abs(dx * g.c + dz * g.s) <= g.hl + g.hw + 0.02 && Math.abs(-dx * g.s + dz * g.c) <= g.hw + 0.02; });
  const sgrid = new Map();
  for (const sd of solids) { const R = Math.hypot(sd[2], sd[3]); for (let i = Math.floor(sd[0] - R); i <= Math.floor(sd[0] + R); i++) for (let j = Math.floor(sd[1] - R); j <= Math.floor(sd[1] + R); j++) { const k = i + ',' + j; if (!sgrid.has(k)) sgrid.set(k, []); sgrid.get(k).push(sd); } }
  const inSol = (x, z) => (sgrid.get(Math.floor(x) + ',' + Math.floor(z)) || []).some(sd => inSolid(sd, x, z, 0.04));
  const lgrid = new Map(); segs.forEach(g => { const R = g.hl + g.hw; for (let i = Math.floor(g.x - R); i <= Math.floor(g.x + R); i++) for (let j = Math.floor(g.z - R); j <= Math.floor(g.z + R); j++) { const k = i + ',' + j; if (!lgrid.has(k)) lgrid.set(k, []); lgrid.get(k).push(g); } });
  // Hauptstraßen zuerst (dichter), dann Nebenstraßen; entlang jeder Straße abwechselnd links und rechts
  const order = [...city.edges.filter(e => e.major), ...city.edges.filter(e => !e.major)];
  for (const e of order) {
    const P = e.pts.map(p => w(...p)), hw = e.wd / S / 2, step = e.major ? 1.5 : 1.8, gap = e.major ? 1.2 : 1.4;
    let s0 = 0, next = 0.5, k = 0;
    for (let i = 0; i < P.length - 1; i++) {
      const [a, b] = P[i], [c, d] = P[i + 1], L = Math.hypot(c - a, d - b); if (L < 1e-4) continue;
      const ux = (c - a) / L, uz = (d - b) / L;
      while (next <= s0 + L) {
        const t = next - s0, side = k++ % 2 ? 1 : -1, off = hw + 0.05;
        const x = a + ux * t - uz * off * side, z = b + uz * t + ux * off * side;
        next += step;
        if (inStreet(x, z) || inSol(x, z) || near(x, z, gap) || !urban(x * S + 200, z * S + 150, 0)) continue;
        spots.push([x, z]); const kk = key(x, z); if (!cell.has(kk)) cell.set(kk, []); cell.get(kk).push([x, z]);
      }
      s0 += L;
    }
  }
  return spots;
}

export function makeDriveRules(city) {
  const P = polys();
  const segs = city.streets.map(([x, z, len, wd, ang]) => ({ x, z, hl: len / 2 + 0.04, hw: wd / 2, c: Math.cos(ang), s: Math.sin(ang) }));
  for (const b of BRIDGES) {
    const [x1, z1] = w(...b.from), [x2, z2] = w(...b.to), ang = Math.atan2(z2 - z1, x2 - x1);
    segs.push({ x: (x1 + x2) / 2, z: (z1 + z2) / 2, hl: Math.hypot(x2 - x1, z2 - z1) / 2 + 0.3, hw: 0.3, c: Math.cos(ang), s: Math.sin(ang), bridge: true });
  }
  const [p0x, p0z] = w(PLAZA_GROUND[0], PLAZA_GROUND[1]), [p1x, p1z] = w(PLAZA_GROUND[2], PLAZA_GROUND[3]);
  // Gebäude in ein Raster sortieren, damit die Prüfung schnell bleibt
  const grid = new Map();
  for (const sd of buildingSolids(city)) {
    const [x, z] = sd, R = Math.hypot(sd[2], sd[3]);
    for (let i = Math.floor(x - R); i <= Math.floor(x + R); i++) for (let j = Math.floor(z - R); j <= Math.floor(z + R); j++) { const k = i + ',' + j; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(sd); }
  }
  const blocked = (x, z) => (grid.get(Math.floor(x) + ',' + Math.floor(z)) || []).some(sd => inSolid(sd, x, z));
  const rgrid = new Map(); segs.forEach(g => { const R = g.hl + g.hw; for (let i = Math.floor(g.x - R); i <= Math.floor(g.x + R); i++) for (let j = Math.floor(g.z - R); j <= Math.floor(g.z + R); j++) { const k = i + ',' + j; if (!rgrid.has(k)) rgrid.set(k, []); rgrid.get(k).push(g); } });
  const onRoad = (x, z) => !blocked(x, z) && ((x >= p0x && x <= p1x && z >= p0z && z <= p1z) || (rgrid.get(Math.floor(x) + ',' + Math.floor(z)) || []).some(g => {
    const dx = x - g.x, dz = z - g.z;
    return Math.abs(dx * g.c + dz * g.s) <= g.hl && Math.abs(-dx * g.s + dz * g.c) <= g.hw;
  }));
  const onBridge = (x, z) => segs.some(g => g.bridge && Math.abs((x - g.x) * g.c + (z - g.z) * g.s) <= g.hl && Math.abs(-(x - g.x) * g.s + (z - g.z) * g.c) <= g.hw);
  const land = (mx, my) => P.islands.some(pl => inPoly(pl, mx, my)) || inMain(mx, my) || inPoly(P.beach, mx, my) || inPoly(P.key, mx, my) || (mx >= PORT[0] + 2 && mx <= PORT[2] - 2 && my >= PORT[1] + 2 && my <= PORT[3]);
  const DR = dockRects();
  const onDock = (x, z, m = 0) => DR.some(([a, b, hx, hz]) => Math.abs(x - a) < hx + m && Math.abs(z - b) < hz + m);
  const onWater = (x, z) => { const mx = x * S + 200, my = z * S + 150; return !onDock(x, z, 0.03) && ring(mx, my, 1.5).every(([a, b]) => !land(a, b)) && Math.abs(mx) < 900; };
  // Roller: überall auf Land (auch abseits der Straßen) und auf Brücken, aber nicht durch Häuser
  const onLand = (x, z) => { const mx = x * S + 200, my = z * S + 150; return !blocked(x, z) && (land(mx, my) || onBridge(x, z) || onDock(x, z)); };
  /** Bodenhöhe für den Roller: Everglades liegen etwas höher */
  const groundY = (x, z) => (onBridge(x, z) ? 0.67 : onDock(x, z) && !land(x * S + 200, z * S + 150) ? 0.36 : 0.67);
  /** Passt das Fahrzeug (Länge len, Breite wid) mit Richtung h an diese Stelle? Prüft Bug, Heck und beide Seiten. */
  const fits = (x, z, h, len, wid, boat) => {
    const c = Math.cos(h), s = -Math.sin(h), ok = boat ? onWater : onLand;
    return [[0, 0], [len / 2, 0], [-len / 2, 0], [len / 2, wid / 2], [len / 2, -wid / 2], [-len / 2, wid / 2], [-len / 2, -wid / 2]]
      .every(([f, q]) => ok(x + c * f - s * q, z + s * f + c * q));
  };
  return { onRoad, onWater, onBridge, onLand, groundY, blocked, fits };
}

/** Küstenlinien (Kartenpunkte) für Steine am Ufer */
export const coastPolys = () => { const p = polys(); return [p.main, p.beach, p.key, ...p.islands]; };

/** Knoten des Straßennetzes mit ihren Kanten (Weltkoordinaten): [{ x, z, out: [{ ux, uz, hw, major }] }] */
function junctions(city) {
  const map = new Map(), key = (x, y) => Math.round(x * 2) + ',' + Math.round(y * 2);
  for (const e of city.edges) {
    const n = e.pts.length;
    for (const [p, q] of [[e.pts[0], e.pts[1]], [e.pts[n - 1], e.pts[n - 2]]]) {
      const k = key(...p); if (!map.has(k)) map.set(k, { p, out: [] });
      const [x, z] = w(...p), [x2, z2] = w(...q), L = Math.hypot(x2 - x, z2 - z) || 1;
      map.get(k).out.push({ ux: (x2 - x) / L, uz: (z2 - z) / L, hw: e.wd / S / 2, major: !!e.major, len: L });
    }
  }
  return [...map.values()].map(j => { const [x, z] = w(...j.p); return { x, z, out: j.out }; });
}
/** Ampeln an Kreuzungen mit einer Hauptstraße: je Zufahrt rechts am Straßenrand [x, z] */
export function trafficLights(city) {
  const out = [];
  for (const j of junctions(city)) {
    if (j.out.length < 3 || j.out.filter(o => o.major).length < 3) continue;
    const reach = Math.max(...j.out.map(o => o.hw));
    for (const o of j.out) if (o.major) out.push([j.x + o.ux * (reach + 0.08) + o.uz * (o.hw + 0.07), j.z + o.uz * (reach + 0.08) - o.ux * (o.hw + 0.07)]);
  }
  return out;
}
/** Mittelstreifen der Hauptstraßen und Zebrastreifen an deren Kreuzungen: { dashes, zebra } je [x, z, länge, breite, winkel] */
export function roadMarks(city) {
  const dashes = [], zebra = [];
  const J = junctions(city), near = new Map();
  for (const j of J) if (j.out.length >= 3) near.set(Math.round(j.x * 4) + ',' + Math.round(j.z * 4), Math.max(...j.out.map(o => o.hw)));
  const clear = (x, z) => near.get(Math.round(x * 4) + ',' + Math.round(z * 4));
  for (const e of city.edges) {
    if (!e.major) continue;
    const P = e.pts.map(p => w(...p)), n = P.length;
    const r0 = clear(...P[0]) || 0, r1 = clear(...P[n - 1]) || 0;
    let s = 0; const total = P.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0), 0);
    for (let k = 0; k < n - 1; k++) {
      const [a, b] = P[k], [c, d] = P[k + 1], L = Math.hypot(c - a, d - b); if (L < 1e-4) continue;
      const ux = (c - a) / L, uz = (d - b) / L, ang = Math.atan2(uz, ux);
      for (let t = (0.32 - (s % 0.32)) % 0.32; t < L; t += 0.32) { const g = s + t; if (g > r0 + 0.25 && g < total - r1 - 0.25) dashes.push([a + ux * t, b + uz * t, 0.16, 0.022, ang]); }
      s += L;
    }
  }
  for (const j of J) {
    if (j.out.length < 3 || !j.out.some(o => o.major)) continue;
    const reach = Math.max(...j.out.map(o => o.hw));
    for (const o of j.out) {
      if (o.len < reach + 0.3) continue;
      const cx = j.x + o.ux * (reach + 0.12), cz = j.z + o.uz * (reach + 0.12), ang = Math.atan2(o.uz, o.ux);
      for (let k = -3; k <= 3; k++) { const q = (k / 3) * (o.hw - 0.04); zebra.push([cx - o.uz * q, cz + o.ux * q, 0.12, 0.03, ang]); }
    }
  }
  return { dashes, zebra };
}
/** Bushaltestellen an den Hauptstraßen: [x, z, winkel] */
export function busStops(city) {
  const out = [], solids = buildingSolids(city);
  let s = 3;
  for (const e of city.edges) {
    if (!e.major || e.pts.length < 2) continue;
    const P = e.pts.map(p => w(...p)), hw = e.wd / S / 2;
    for (let k = 0; k < P.length - 1; k++) {
      const [a, b] = P[k], [c, d] = P[k + 1], L = Math.hypot(c - a, d - b); if (L < 1e-4) continue;
      const ux = (c - a) / L, uz = (d - b) / L;
      for (let t = 0; t < L; t += 0.2) {
        s += 0.2; if (s < 7) continue;
        const x = a + ux * t - uz * (hw + 0.2), z = b + uz * t + ux * (hw + 0.2);
        if (solids.some(sd => Math.abs(sd[0] - x) < 1.5 && Math.abs(sd[1] - z) < 1.5 && inSolid(sd, x, z, 0.16))) continue;
        out.push([x, z, -Math.atan2(uz, ux)]); s = 0;
      }
    }
  }
  return out;
}

/** Flache Strände: Küstenabschnitte, an denen der Sand flach ins Wasser läuft.
 * Liefert Läufe von [x, y, nx, ny] (Kartenpunkte, Normale zeigt aufs Wasser). */
const BEACH_PICK = p => [
    [p.beach, (x, y) => x > beachAt(y, 0.55) && y > -96 && y < 196],
    [p.key, (x, y) => y > 250 || x > 336],
    [p.main, (x, y) => y > 258 && y < 300 && x > 200],
    [p.main, (x, y) => y > -50 && y < 10 && x > 240],
  ];
/** Uferabschnitte ohne Sandstrand, je mit eigener Gestaltung: Kaimauer mit Promenade (Stadt), Steinschüttung, Mangroven-Schlick.
 *  Liefert Läufe [{ type, pts: [[x, y, nx, ny, s]] }] */
export function coastRuns() {
  const p = polys(), beach = BEACH_PICK(p);
  const isBeach = (poly, x, y) => beach.some(([bp, ok]) => bp === poly && ok(x, y));
  const typeOf = (name, x, y) => {
    if (name === 'bkey') return 'wall';
    if (name === 'beach') return 'wall';          // Buchtseite von Miami Beach
    if (name === 'key' || name === 'fisher') return 'rocks';
    if (x < 172) return 'mangrove';
    if (y < -84 && x > 189 && x < 263) return null; // unter dem Hafen
    return (x > 236 && y > -30 && y < 230) ? 'wall' : 'rocks';
  };
  const sets = [['main', p.main], ['beach', p.beach], ['key', p.key], ...ISLANDS.map((isl, i) => [isl.id, p.islands[i]])];
  const runs = [];
  for (const [name, poly] of sets) {
    const L = poly.length; let cur = null, s = 0;
    const flush = () => { if (cur && cur.pts.length > 2) runs.push(cur); cur = null; };
    for (let i = 0; i <= L; i++) {
      const k = i % L, [x, y] = poly[k];
      if (i) s += Math.hypot(x - poly[(k - 1 + L) % L][0], y - poly[(k - 1 + L) % L][1]);
      const t = isBeach(poly, x, y) ? null : typeOf(name, x, y);
      const a = poly[(k - 1 + L) % L], b = poly[(k + 1) % L];
      let nx = b[1] - a[1], ny = -(b[0] - a[0]); const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      if (inPoly(poly, x + nx * 2, y + ny * 2)) { nx = -nx; ny = -ny; }
      const pt = [x, y, nx, ny, s];
      if (!cur || cur.type !== t) { const last = cur && cur.pts[cur.pts.length - 1]; flush(); if (t) cur = { type: t, pts: last ? [last, pt] : [pt] }; }
      else cur.pts.push(pt);
    }
    flush();
  }
  return runs;
}
export function beachRuns() {
  const p = polys();
  const pick = [
    [p.beach, (x, y) => x > beachAt(y, 0.55) && y > -96 && y < 196],          // Atlantikseite von Miami Beach
    [p.key, (x, y) => y > 250 || x > 336],                                       // Südseite von Key Biscayne
    [p.main, (x, y) => y > 258 && y < 300 && x > 200],                           // Bucht südlich deiner Wohnung
    [p.main, (x, y) => y > -50 && y < 10 && x > 240],                            // Nordufer
  ];
  const runs = [];
  for (const [poly, ok] of pick) {
    let run = [];
    const L = poly.length;
    for (let i = 0; i < L; i++) {
      const [x, y] = poly[i];
      if (!ok(x, y)) { if (run.length > 6) runs.push(run); run = []; continue; }
      const a = poly[(i - 1 + L) % L], b = poly[(i + 1) % L];
      let nx = b[1] - a[1], ny = -(b[0] - a[0]); const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      if (inPoly(poly, x + nx * 2, y + ny * 2)) { nx = -nx; ny = -ny; }
      run.push([x, y, nx, ny]);
    }
    if (run.length > 6) runs.push(run);
  }
  return runs;
}

/** Straßennetz für den Verkehr: Knoten (Kartenpunkte) und gerichtete Kanten mit Polylinie in Weltkoordinaten */
export function roadGraph(city) {
  const nodes = [], find = (x, y, tol) => { let best = -1, bd = tol; nodes.forEach(([a, b], i) => { const d = Math.hypot(a - x, b - y); if (d < bd) { bd = d; best = i; } }); return best; };
  const node = (x, y, tol = 0.8) => { const i = find(x, y, tol); if (i >= 0) return i; nodes.push([x, y]); return nodes.length - 1; };
  const list = [];
  const add = (pts, wd, y, tol, bridge = false) => {
    const a = node(...pts[0], tol), b = node(...pts[pts.length - 1], tol);
    if (a === b) return;
    const wp = pts.map(([x, z]) => w(x, z));
    const len = wp.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - wp[i - 1][0], p[1] - wp[i - 1][1]) : 0), 0);
    list.push({ a, b, pts: wp, len, lane: bridge ? 0.12 : wd / S / 4, y, bridge });
  };
  for (const e of city.edges) add(e.pts, e.wd, 0.7, 0.8);
  for (const br of BRIDGES) if (br.cars) add([br.from, br.to], 2.8, 0.72, 4, true);
  const out = nodes.map(() => []);
  list.forEach((e, i) => { out[e.a].push({ e: i, dir: 1 }); out[e.b].push({ e: i, dir: -1 }); });
  return { nodes, edges: list, out };
}

/** Uferlinie: größtes x (Kartenpunkte) zwischen x0 und x1 auf Höhe y, das noch auf dem Festland liegt */
export function shoreX(y, x0, x1) {
  const P = polys(); let last = x0;
  for (let x = x0; x <= x1; x += 0.2) { if (inMain(x, y)) last = x; else if (x > last + 1) break; }
  return last;
}
let DOCKS;
/**
 * Stege (Weltkoordinaten, alle zeigen nach Osten aufs Wasser): Anleger am Ufer, Steg hinaus, Fingerstege quer.
 * fingers: [abstand vom Ufer, länge, seite (-1 Nord, 1 Süd, 0 beide)]
 */
export function docks() {
  if (DOCKS) return DOCKS;
  const mk = (id, my, len, fingers) => { const [x, z] = w(shoreX(my, 236, 290), my); return { id, x, z, len, fingers }; };
  DOCKS = [
    mk('hq', 70, 2.1, [[0.55, 0.78, 0], [1.2, 0.78, 0], [1.85, 0.78, 0]]),
    mk('home', 246, 2.5, [[1.0, 0.72, -1], [1.6, 0.72, -1], [2.2, 0.72, -1]]),
  ];
  return DOCKS;
}
/** Rechtecke der Stege [x, z, halbe Breite x, halbe Breite z] für Kollision und Roller */
export function dockRects() {
  const out = [];
  for (const d of docks()) {
    out.push([d.x + (d.len + 0.25) / 2 - 0.25, d.z, (d.len + 0.25) / 2, 0.09]);
    for (const [t, l, side] of d.fingers) for (const sd of side ? [side] : [-1, 1]) out.push([d.x + t, d.z + sd * (l / 2 + 0.06), 0.055, l / 2]);
  }
  return out;
}
/** Liegeplatz deines Bootes: längsseits an der Südseite des Stegs vor deiner Wohnung (Kartenpunkte) */
export function homeBerth() { const d = docks()[1]; return [(d.x + 1.35) * S + 200, (d.z + 0.22) * S + 150]; }
