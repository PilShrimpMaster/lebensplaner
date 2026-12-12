// Spielregeln: XP, Level, Ränge, Druckanzeigen, Serien, Abzeichen.
import { today, diffDays, addDays, weekStart, isoWeek } from './dates.js';
import { RANKS, AREAS, AREA_KEYS } from './world.js';

export const COLD_AFTER_DAYS = 14;

export const isCold = (c, t = today()) => c.status === 'open' && !!c.due && diffDays(t, c.due) >= COLD_AFTER_DAYS;
export const isOverdue = (c, t = today()) => c.status === 'open' && !!c.due && diffDays(t, c.due) > 0;
export const isDue = (c, t = today()) => c.status === 'open' && !!c.due && diffDays(c.due, t) <= 0;

/** XP für den Abschluss eines ganzen Falls */
export function caseXP(c, t = today()) {
  let xp;
  switch (c.type) {
    case 'routine': xp = 10; break;
    case 'gross': xp = 50; break;           // Abschlussbonus; Spuren zählen extra
    case 'ziel': xp = 40 + 10 * (c.effort || 1); break;
    case 'sonder': xp = 75; break;
    default: xp = { 1: 25, 2: 35, 3: 50 }[c.effort || 1] || 25;
  }
  if (isCold(c, t)) xp *= 2;
  return xp;
}
export const STEP_XP = 50;
export const BALANCE_BONUS = 20;
export const coinsFor = xp => Math.floor(xp / 5);

/* ---------- Level ---------- */
// Von Level L auf L+1 braucht man step*L XP.
export function levelInfo(xp, step = 100, cap = Infinity) {
  let level = 1, need = step, rest = Math.max(0, xp);
  while (rest >= need && level < cap) { rest -= need; level++; need = step * level; }
  return { level, into: rest, need, pct: level >= cap ? 1 : rest / need };
}
export const rankFor = level => [...RANKS].reverse().find(r => level >= r.min) || RANKS[0];
export const nextRank = level => RANKS.find(r => r.min > level) || null;

/* ---------- Auswertung des Protokolls ---------- */
export function summarize(log) {
  const s = { xp: 0, coins: 0, byArea: Object.fromEntries(AREA_KEYS.map(k => [k, 0])), cases: 0, spent: 0 };
  for (const e of log) {
    if (e.kind === 'spend') { s.spent += e.coins || 0; continue; }
    s.xp += e.xp || 0; s.coins += e.coins || 0;
    if (e.area && s.byArea[e.area] != null) s.byArea[e.area] += e.xp || 0;
    if (e.kind === 'case') s.cases++;
  }
  s.coins -= s.spent;
  s.level = levelInfo(s.xp);
  s.rank = rankFor(s.level.level);
  s.next = nextRank(s.level.level);
  s.areaLevels = Object.fromEntries(AREA_KEYS.map(k => [k, levelInfo(s.byArea[k], 50, 10)]));
  return s;
}

/** Tagesserie mit Gnade: pro Kalenderwoche darf ein Tag fehlen. */
export function streak(log, t = today()) {
  const days = new Set(log.filter(e => e.kind === 'case' || e.kind === 'step').map(e => e.date));
  if (!days.size) return 0;
  let d = days.has(t) ? t : addDays(t, -1);
  let n = 0; const graceUsed = new Set();
  for (let i = 0; i < 3650; i++) {
    if (days.has(d)) n++;
    else {
      const w = weekStart(d);
      if (graceUsed.has(w) || n === 0) break;
      graceUsed.add(w);
    }
    d = addDays(d, -1);
  }
  return n;
}

/** Verdachtsdruck 0..100: steigt mit überfälligen offiziellen Fällen */
export function suspicion(cases, t = today()) {
  let v = 0;
  for (const c of cases) if (c.file === 'offiziell' && isOverdue(c, t)) v += 12 + 4 * Math.min(10, diffDays(t, c.due));
  return Math.min(100, v);
}

/** Innere Unruhe 0..100: Tage seit dem letzten Schritt in einer privaten Ermittlung */
export function unrest(cases, log, t = today()) {
  if (!cases.some(c => c.file === 'privat' && c.status === 'open')) return 0;
  const last = log.filter(e => e.file === 'privat' && (e.kind === 'case' || e.kind === 'step')).map(e => e.date).sort().pop();
  if (!last) return 35;
  return Math.min(100, Math.max(0, diffDays(t, last) - 1) * 18);
}

/** Sortierung für das Briefing: überfällig, offiziell, Aufwand, Datum */
export function briefingOrder(a, b, t = today()) {
  const k = c => [isOverdue(c, t) ? 0 : 1, c.file === 'offiziell' ? 0 : 1, -(c.effort || 1), c.due || '9999'];
  const ka = k(a), kb = k(b);
  for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return ka[i] < kb[i] ? -1 : 1;
  return 0;
}

/* ---------- Abzeichen ---------- */
export const BADGES = [
  { id: 'first',   title: 'Erster Fall',        desc: 'Den ersten Fall abgeschlossen',             test: (s) => s.sum.cases >= 1 },
  { id: 'ten',     title: 'Routine im Revier',  desc: '10 Fälle abgeschlossen',                    test: (s) => s.sum.cases >= 10 },
  { id: 'hundred', title: 'Hundert Akten',      desc: '100 Fälle abgeschlossen',                   test: (s) => s.sum.cases >= 100 },
  { id: 'night',   title: 'Nachtschicht',       desc: 'Einen Fall nach 22 Uhr abgeschlossen',      test: (s) => s.log.some(e => e.kind === 'case' && new Date(e.at).getHours() >= 22) },
  { id: 'cold',    title: 'Cold Case gelöst',   desc: 'Einen Fall erledigt, der 14 Tage lag',      test: (s) => s.log.some(e => e.cold) },
  { id: 'balance', title: 'Gleichgewicht',      desc: 'An einem Tag in 3 Bereichen etwas erledigt', test: (s) => s.log.some(e => e.kind === 'bonus') },
  { id: 'week',    title: 'Sieben Tage Dienst', desc: '7 Tage Serie',                              test: (s) => s.bestStreak >= 7 },
  { id: 'month',   title: 'Eiserner Ermittler', desc: '30 Tage Serie',                             test: (s) => s.bestStreak >= 30 },
  { id: 'allthree',title: 'Ganz Miami kennt dich', desc: 'Alle Bereiche auf Ortsrang 3',           test: (s) => AREA_KEYS.every(k => s.sum.areaLevels[k].level >= 3) },
  { id: 'private', title: 'Doppelleben',        desc: '10 private Ermittlungsschritte',            test: (s) => s.log.filter(e => e.file === 'privat' && (e.kind === 'case' || e.kind === 'step')).length >= 10 },
];

export function bestStreak(log) {
  const days = [...new Set(log.filter(e => e.kind === 'case' || e.kind === 'step').map(e => e.date))].sort();
  let best = 0;
  for (const d of days) best = Math.max(best, streak(log, d));
  return best;
}

/** Episodentitel einer Woche aus dem stärksten Bereich */
const EPISODE = {
  schule: ['Die Akte im Archiv', 'Nachtschicht in der Bibliothek', 'Prüfung unter Neonlicht'],
  arbeit: ['Akten im Morgengrauen', 'Ein Fall zu viel', 'Überstunden in Downtown'],
  privat: ['Café con Leche', 'Lichter über der Marina', 'Ein Abend in Little Havana'],
  sport: ['Spuren im Sand', 'Hitze am Ocean Drive', 'Lauf gegen die Sonne'],
  gesundheit: ['Ruhe vor dem Sturm', 'Der Leuchtturm', 'Atempause auf Key Biscayne'],
  freundin: ['Abendrot in Coral Gables', 'Ein Tisch für zwei', 'Spaziergang am Wasser'],
  freizeit: ['Ein Tag am Strand', 'Lichter am Riesenrad', 'Wochenende in Miami Beach'],
  none: ['Stille über der Bay', 'Wenn der Funk schweigt', 'Die ruhige Woche'],
};
export function episodeTitle(log, t = today()) {
  const ws = weekStart(t);
  const xp = {};
  for (const e of log) if (e.date >= ws && e.area && e.xp) xp[e.area] = (xp[e.area] || 0) + e.xp;
  const top = Object.entries(xp).sort((a, b) => b[1] - a[1])[0];
  const key = top ? top[0] : 'none';
  const list = EPISODE[key];
  const w = isoWeek(t);
  return { number: w, title: list[w % list.length], area: top ? AREAS[key].label : null };
}
