// Lokale Datenbank (IndexedDB über Dexie) und alle Datenaktionen.
import Dexie from 'dexie';
import { today, addDays, weekStart } from './logic/dates.js';
import { nextDue } from './logic/recurrence.js';
import { caseXP, coinsFor, STEP_XP, BALANCE_BONUS, isCold } from './logic/game.js';
import { AREAS } from './logic/world.js';

export const db = new Dexie('lebensplaner-ccpd');
db.version(1).stores({
  cases: 'id, status, file, area, due, createdAt',
  log: 'id, caseId, date, kind',
  meta: 'key',
});

/* ---------- Änderungsverfolgung für den Sync ----------
 * Jede Akte und jeder Meta-Eintrag bekommt updatedAt. Gelöschte Einträge merken wir uns als
 * „Grabsteine“ (localStorage), damit eine Löschung auch auf anderen Geräten ankommt. */
export const track = { muted: false, onDirty: null };
const TOMB_KEY = 'lp-tombstones';
export const readTombs = () => { try { return JSON.parse(localStorage.getItem(TOMB_KEY) || '[]'); } catch { return []; } };
export const writeTombs = list => { try { localStorage.setItem(TOMB_KEY, JSON.stringify(list.slice(-5000))); } catch { /* voll */ } };
const dirty = () => { if (track.onDirty) setTimeout(track.onDirty, 0); };
for (const t of ['cases', 'meta']) {
  db[t].hook('creating', (pk, obj) => { if (!track.muted) { obj.updatedAt = Date.now(); dirty(); } });
  db[t].hook('updating', () => { if (!track.muted) { dirty(); return { updatedAt: Date.now() }; } });
}
db.log.hook('creating', () => { if (!track.muted) dirty(); });
for (const t of ['cases', 'log', 'meta']) db[t].hook('deleting', pk => {
  if (track.muted) return;
  const list = readTombs(); list.push({ t, id: pk, at: Date.now() }); writeTombs(list); dirty();
});
/** Schreiben ohne Änderungsverfolgung (Sync-Abgleich, Wiederherstellen, Löschen) */
export async function untracked(fn) { track.muted = true; try { return await fn(); } finally { track.muted = false; } }

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export async function getMeta(key, fallback = null) { const r = await db.meta.get(key); return r ? r.value : fallback; }
export const setMeta = (key, value) => db.meta.put({ key, value });

export const DEFAULT_SETTINGS = { name: '', voice: true, vibrate: true, sound: true, briefingSize: 3, onboarded: false, rewards: [], cityMode: 'auto' };
export async function getSettings() { return { ...DEFAULT_SETTINGS, ...(await getMeta('settings', {})) }; }
export async function saveSettings(patch) { const s = await getSettings(); await setMeta('settings', { ...s, ...patch }); }

async function nextCaseNo() {
  const n = (await getMeta('seq', 0)) + 1; await setMeta('seq', n);
  return `${AGENCY_PREFIX}-${new Date().getFullYear()}-${String(n).padStart(4, '0')}`;
}
const AGENCY_PREFIX = 'CCPD';

export function blankCase(patch = {}) {
  const area = patch.area || 'privat';
  return {
    title: '', area, file: AREAS[area].file, type: 'fall', effort: 1,
    due: null, rec: null, steps: [], notes: '', ...patch,
  };
}

export async function createCase(data) {
  const c = { ...blankCase(), ...data, id: uid(), no: await nextCaseNo(), status: 'open', createdAt: Date.now(), doneAt: null };
  await db.cases.put(c);
  return c;
}
export const updateCase = (id, patch) => db.cases.update(id, patch);
export async function deleteCase(id) { await db.cases.delete(id); }

async function logEntry(e) { const entry = { id: uid(), at: Date.now(), date: today(), ...e }; await db.log.put(entry); return entry; }

async function maybeBalanceBonus(t) {
  const entries = await db.log.where('date').equals(t).toArray();
  if (entries.some(e => e.kind === 'bonus')) return null;
  const areas = new Set(entries.filter(e => e.kind === 'case' || e.kind === 'step').map(e => e.area));
  if (areas.size < 3) return null;
  return logEntry({ kind: 'bonus', xp: BALANCE_BONUS, coins: coinsFor(BALANCE_BONUS), title: 'Balance-Bonus: drei Bereiche an einem Tag' });
}

/** Fall abschließen. Gibt {xp, coins, cold, bonus, next} zurück. */
export async function completeCase(id) {
  return db.transaction('rw', db.cases, db.log, async () => {
    const c = await db.cases.get(id); if (!c || c.status !== 'open') return null;
    const t = today();
    const cold = isCold(c, t);
    const xp = caseXP(c, t);
    await logEntry({ kind: 'case', caseId: c.id, title: c.title, area: c.area, file: c.file, xp, coins: coinsFor(xp), cold });
    let next = null;
    if (c.rec) {
      const ws = weekStart(t);
      const n = await db.log.where('caseId').equals(c.id).filter(e => e.kind === 'case' && e.date >= ws).count();
      next = nextDue(c.rec, c.due, t, n);
      await db.cases.update(c.id, { due: next, steps: (c.steps || []).map(s => ({ ...s, done: false })), lastDoneAt: Date.now() });
    } else {
      await db.cases.update(c.id, { status: 'done', doneAt: Date.now() });
    }
    const bonus = await maybeBalanceBonus(t);
    return { xp, coins: coinsFor(xp), cold, bonus, next, title: c.title };
  });
}

/** Erledigten Fall wieder öffnen (letzten Protokolleintrag entfernen) */
export async function reopenCase(id) {
  return db.transaction('rw', db.cases, db.log, async () => {
    const entries = await db.log.where('caseId').equals(id).filter(e => e.kind === 'case').sortBy('at');
    const last = entries.pop(); if (last) await db.log.delete(last.id);
    await db.cases.update(id, { status: 'open', doneAt: null });
  });
}

/** Spur (Teilschritt) abhaken; gibt XP zurück, wenn neu erledigt */
export async function toggleStep(caseId, stepId) {
  return db.transaction('rw', db.cases, db.log, async () => {
    const c = await db.cases.get(caseId); if (!c) return null;
    const steps = (c.steps || []).map(s => s.id === stepId ? { ...s, done: !s.done } : s);
    await db.cases.update(caseId, { steps });
    const s = steps.find(x => x.id === stepId);
    if (s.done) {
      const xp = c.type === 'gross' || c.type === 'ziel' ? STEP_XP : 10;
      await logEntry({ kind: 'step', caseId, stepId, title: `${c.title}: ${s.title}`, area: c.area, file: c.file, xp, coins: coinsFor(xp) });
      const bonus = await maybeBalanceBonus(today());
      return { xp, bonus };
    }
    const prev = await db.log.where('caseId').equals(caseId).filter(e => e.kind === 'step' && e.stepId === stepId).sortBy('at');
    const last = prev.pop(); if (last) await db.log.delete(last.id);
    return null;
  });
}

export async function spendCoins(reward) {
  await logEntry({ kind: 'spend', coins: reward.cost, title: `Belohnung eingelöst: ${reward.title}` });
}

/* ---------- Backup ---------- */
export async function exportAll() {
  const [cases, log, meta] = await Promise.all([db.cases.toArray(), db.log.toArray(), db.meta.toArray()]);
  return JSON.stringify({ app: 'LebenPlaner-CCPD', version: 1, exported: new Date().toISOString(), cases, log, meta }, null, 1);
}

export async function importAll(text) {
  const o = JSON.parse(text);
  if (o && o.app === 'LebenPlaner' && o.data) return importOldApp(o.data);
  if (!o || o.app !== 'LebenPlaner-CCPD' || !Array.isArray(o.cases)) throw new Error('Datei nicht erkannt');
  const now = Date.now();
  await untracked(() => db.transaction('rw', db.cases, db.log, db.meta, async () => {
    await Promise.all([db.cases.clear(), db.log.clear(), db.meta.clear()]);
    await db.cases.bulkPut(o.cases.map(c => ({ ...c, updatedAt: now }))); await db.log.bulkPut(o.log || []); await db.meta.bulkPut((o.meta || []).map(m => ({ ...m, updatedAt: now })));
  }));
  dirty();
  return { kind: 'restore', cases: o.cases.length };
}

/** Löscht nur dieses Gerät und trennt den Sync, damit verbundene Geräte nichts verlieren */
export async function wipeAll() {
  await untracked(() => Promise.all([db.cases.clear(), db.log.clear(), db.meta.clear()]));
  try { localStorage.removeItem('lp-sync'); localStorage.removeItem(TOMB_KEY); } catch { /* egal */ }
}

/* ---------- Import aus der alten LebenPlaner-App ---------- */
const OLD_AREA = { karriere: 'arbeit', gesundheit: 'gesundheit', beziehung: 'privat', familie: 'privat', wachstum: 'schule', finanzen: 'privat' };
const TAG_AREA = { arbeit: 'arbeit', job: 'arbeit', schule: 'schule', lernen: 'schule', lesen: 'schule', uni: 'schule', sport: 'sport', fitness: 'sport', gesundheit: 'gesundheit', familie: 'privat', finanzen: 'privat', wohnen: 'privat' };

export function mapOldArea(item, goals = []) {
  for (const tag of item.tags || []) if (TAG_AREA[tag]) return TAG_AREA[tag];
  if (item.goalId) { const g = goals.find(x => x.id === item.goalId); if (g) return mapOldArea({ tags: g.tags, area: g.area }); }
  return OLD_AREA[item.area] || 'privat';
}
export function mapOldRec(rec) {
  if (!rec) return null;
  if (rec.freq === 'daily') return rec.interval > 1 ? { kind: 'interval', every: rec.interval } : { kind: 'daily' };
  if (rec.freq === 'weekly') return rec.days && rec.days.length ? { kind: 'weekly', days: rec.days } : { kind: 'interval', every: 7 * (rec.interval || 1) };
  if (rec.freq === 'monthly') return { kind: 'monthly' };
  return null;
}

export async function importOldApp(data) {
  const goals = data.goals || [];
  const t = today();
  let n = 0;
  for (const k of (data.tasks || []).filter(x => !x.done)) {
    const area = mapOldArea(k, goals);
    await createCase({ title: k.title, area, file: AREAS[area].file, due: k.due || null, rec: mapOldRec(k.rec), effort: k.prio === 1 ? 3 : k.prio === 2 ? 2 : 1, notes: k.notes || '' });
    n++;
  }
  for (const g of goals.filter(x => x.status !== 'erledigt' && x.status !== 'archiv')) {
    const area = mapOldArea({ tags: g.tags, area: g.area });
    await createCase({ title: g.title, area, file: 'privat', type: 'ziel', effort: 3, notes: g.why || '', steps: (g.milestones || []).map(m => ({ id: uid(), title: m.title, done: !!m.done })) });
    n++;
  }
  for (const h of data.habits || []) {
    const area = h.area === 'gesundheit' ? (/lauf|sport|schritt|training/i.test(h.title) ? 'sport' : 'gesundheit') : OLD_AREA[h.area] || 'privat';
    const rec = h.freq === 'weekly' ? { kind: 'perWeek', times: h.target || 3 } : h.days && h.days.length && h.days.length < 7 ? { kind: 'weekly', days: h.days } : { kind: 'daily' };
    await createCase({ title: h.title, area, file: AREAS[area].file, type: 'routine', rec, due: t });
    n++;
  }
  return { kind: 'old', cases: n };
}

/* ---------- Beispieldaten ---------- */
export async function loadDemo() {
  const t = today(); const d = n => addDays(t, n);
  const s = (...titles) => titles.map((title, i) => ({ id: uid(), title, done: i === 0 }));
  const list = [
    { title: 'Mathe-Hausaufgabe Seite 84', area: 'schule', due: d(0), effort: 2 },
    { title: 'Vokabeln Englisch Unit 5', area: 'schule', type: 'routine', rec: { kind: 'weekly', days: [0, 2, 4] }, due: d(0) },
    { title: 'Referat Geschichte', area: 'schule', type: 'gross', due: d(9), effort: 3, steps: s('Thema wählen', 'Quellen sammeln', 'Folien bauen', 'Probevortrag') },
    { title: 'Schichtplan für nächste Woche abgeben', area: 'arbeit', due: d(-2), effort: 1 },
    { title: 'Bericht für die Chefin fertigstellen', area: 'arbeit', due: d(1), effort: 3 },
    { title: '3× Training', area: 'sport', type: 'routine', rec: { kind: 'perWeek', times: 3 }, due: d(0) },
    { title: '10 km unter einer Stunde laufen', area: 'sport', type: 'ziel', effort: 3, steps: s('5 km ohne Pause', '7 km am Stück', '10 km locker', '10 km unter 60 Minuten') },
    { title: '2 Liter Wasser trinken', area: 'gesundheit', type: 'routine', rec: { kind: 'daily' }, due: d(0) },
    { title: 'Zahnarzttermin vereinbaren', area: 'gesundheit', due: d(-20), effort: 1 },
    { title: 'Oma anrufen', area: 'privat', due: d(0) },
    { title: 'Zimmer aufräumen', area: 'privat', due: d(2) },
    { title: 'Gitarre lernen: erstes Lied spielen', area: 'privat', type: 'ziel', effort: 2, steps: s('Gitarre stimmen', 'Vier Grundakkorde', 'Akkordwechsel flüssig', 'Erstes Lied komplett') },
  ];
  for (const c of list) await createCase({ ...c, file: AREAS[c.area].file });
}

export async function requestPersist() { try { return navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false; } catch { return false; } }

