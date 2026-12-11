// Sync zwischen Geräten über ein geheimes GitHub-Gist. Die Daten werden vorher im Browser mit
// deinem Passwort verschlüsselt (AES-GCM); im Gist liegt nur unlesbarer Text.
import { db, track, untracked, readTombs, writeTombs } from './db.js';

const FILE = 'lebensplaner-ccpd-sync.json';
const API = 'https://api.github.com';
const CFG_KEY = 'lp-sync';

/* ---------- Einstellungen (nur auf diesem Gerät) ---------- */
export function getSyncConfig() { try { return JSON.parse(localStorage.getItem(CFG_KEY) || 'null'); } catch { return null; } }
export function setSyncConfig(cfg) { if (cfg) localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); else localStorage.removeItem(CFG_KEY); }

/* ---------- Zusammenführen (rein, ohne Datenbank; getestet) ---------- */
const byId = (list, key = 'id') => new Map(list.map(x => [x[key], x]));
function mergeTable(a = [], b = [], key, stamp) {
  const m = byId(a, key);
  for (const r of b) { const l = m.get(r[key]); if (!l || (stamp(r) || 0) > (stamp(l) || 0)) m.set(r[key], r); }
  return [...m.values()];
}
/** Zwei Datenstände zusammenführen: neuester Stand je Eintrag gewinnt, Löschungen gewinnen über ältere Stände */
export function mergeData(local, remote) {
  const tkey = x => x.t + ':' + x.id;
  const tm = new Map();
  for (const t of [...(local.tombs || []), ...(remote.tombs || [])]) { const k = tkey(t); if (!tm.has(k) || tm.get(k).at < t.at) tm.set(k, t); }
  const dead = (t, id, at) => { const x = tm.get(t + ':' + id); return x && x.at >= (at || 0); };
  const cases = mergeTable(local.cases, remote.cases, 'id', x => x.updatedAt || x.createdAt).filter(c => !dead('cases', c.id, c.updatedAt || c.createdAt));
  const log = mergeTable(local.log, remote.log, 'id', x => x.at).filter(e => !dead('log', e.id, e.at));
  let meta = mergeTable(local.meta, remote.meta, 'key', x => x.updatedAt).filter(m => !dead('meta', m.key, m.updatedAt));
  // Fallnummern: höchster Zähler gewinnt, damit keine Nummer doppelt vergeben wird
  const seqs = [...(local.meta || []), ...(remote.meta || [])].filter(m => m.key === 'seq').map(m => m.value || 0);
  if (seqs.length) meta = meta.map(m => (m.key === 'seq' ? { ...m, value: Math.max(...seqs) } : m));
  return { cases, log, meta, tombs: [...tm.values()] };
}

/* ---------- Verschlüsselung ---------- */
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function keyFrom(pass, salt) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 210000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function encrypt(obj, pass) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFrom(pass, salt), enc.encode(JSON.stringify(obj)));
  // Große Daten in Stücken kodieren (String.fromCharCode verträgt nicht beliebig viele Argumente)
  const bytes = new Uint8Array(data); let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { app: 'LebenPlaner-CCPD-sync', v: 1, salt: b64(salt), iv: b64(iv), data: btoa(bin), saved: new Date().toISOString() };
}
export async function decrypt(box, pass) {
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, await keyFrom(pass, unb64(box.salt)), unb64(box.data));
    return JSON.parse(dec.decode(plain));
  } catch { throw new Error('Passwort falsch oder Daten beschädigt.'); }
}

/* ---------- GitHub-Gist ---------- */
async function gh(token, path, opts = {}) {
  const r = await fetch(API + path, { ...opts, headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28', ...(opts.body ? { 'Content-Type': 'application/json' } : {}) } });
  if (r.status === 401) throw new Error('Token ungültig oder abgelaufen.');
  if (r.status === 403 || r.status === 404) throw new Error('Kein Zugriff. Hat der Token das Recht „gist“?');
  if (!r.ok) throw new Error(`GitHub antwortet mit Fehler ${r.status}.`);
  return r.status === 204 ? null : r.json();
}
async function findGist(token) {
  for (let page = 1; page <= 5; page++) {
    const list = await gh(token, `/gists?per_page=100&page=${page}`);
    const hit = list.find(g => g.files && g.files[FILE]);
    if (hit) return hit.id;
    if (list.length < 100) return null;
  }
  return null;
}
async function readGist(token, id) {
  const g = await gh(token, `/gists/${id}`);
  const f = g.files && g.files[FILE]; if (!f) return null;
  const text = f.truncated ? await (await fetch(f.raw_url)).text() : f.content;
  return JSON.parse(text);
}
const writeGist = (token, id, box) => gh(token, `/gists/${id}`, { method: 'PATCH', body: JSON.stringify({ files: { [FILE]: { content: JSON.stringify(box) } } }) });
const createGist = async (token, box) => (await gh(token, '/gists', { method: 'POST', body: JSON.stringify({ description: 'LebenPlaner CCPD – verschlüsselter Sync', public: false, files: { [FILE]: { content: JSON.stringify(box) } } }) })).id;

/* ---------- Ablauf ---------- */
async function localData() {
  const [cases, log, meta] = await Promise.all([db.cases.toArray(), db.log.toArray(), db.meta.toArray()]);
  return { cases, log, meta, tombs: readTombs() };
}
async function applyLocal(merged, before) {
  const ids = (list, k = 'id') => new Set(list.map(x => x[k]));
  const keepC = ids(merged.cases), keepL = ids(merged.log), keepM = ids(merged.meta, 'key');
  await untracked(() => db.transaction('rw', db.cases, db.log, db.meta, async () => {
    await db.cases.bulkDelete(before.cases.filter(c => !keepC.has(c.id)).map(c => c.id));
    await db.log.bulkDelete(before.log.filter(e => !keepL.has(e.id)).map(e => e.id));
    await db.meta.bulkDelete(before.meta.filter(m => !keepM.has(m.key)).map(m => m.key));
    await db.cases.bulkPut(merged.cases); await db.log.bulkPut(merged.log); await db.meta.bulkPut(merged.meta);
  }));
  writeTombs(merged.tombs);
}

let running = null;
/** Einmal abgleichen: holen, zusammenführen, lokal speichern, verschlüsselt hochladen */
export function syncNow() {
  if (running) return running;
  running = (async () => {
    const cfg = getSyncConfig(); if (!cfg || !cfg.token || !cfg.pass) throw new Error('Sync ist nicht eingerichtet.');
    let id = cfg.gistId || await findGist(cfg.token);
    const local = await localData();
    let merged = local;
    if (id) {
      const box = await readGist(cfg.token, id).catch(e => { if (/Kein Zugriff/.test(e.message)) return null; throw e; });
      if (box) merged = mergeData(local, await decrypt(box, cfg.pass));
      else id = null;
    }
    await applyLocal(merged, local);
    const box = await encrypt({ cases: merged.cases, log: merged.log, meta: merged.meta, tombs: merged.tombs }, cfg.pass);
    if (id) await writeGist(cfg.token, id, box); else id = await createGist(cfg.token, box);
    const at = new Date().toISOString();
    setSyncConfig({ ...cfg, gistId: id, lastSync: at, lastError: null });
    return { at, cases: merged.cases.length };
  })().catch(e => { const cfg = getSyncConfig(); if (cfg) setSyncConfig({ ...cfg, lastError: e.message }); throw e; })
    .finally(() => { running = null; });
  return running;
}

/** Automatisch: beim Start, 20 s nach einer Änderung und beim Verlassen der App */
let timer = null;
export function startAutoSync(onDone) {
  const run = () => { if (getSyncConfig()) syncNow().then(r => onDone && onDone(null, r), e => onDone && onDone(e)); };
  track.onDirty = () => { if (!getSyncConfig()) return; clearTimeout(timer); timer = setTimeout(run, 20000); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && timer) { clearTimeout(timer); timer = null; run(); } });
  setTimeout(run, 1500);
}
