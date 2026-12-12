import { useState } from 'react';
import { Icon, useFx } from '../components/ui.jsx';
import { saveSettings, exportAll, importAll, wipeAll, loadDemo, requestPersist } from '../db.js';
import { today } from '../logic/dates.js';
import { getSyncConfig, setSyncConfig, syncNow } from '../sync.js';
import { MODES } from './Stadt.jsx';

const download = (name, text) => {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
};

const TOKEN_URL = 'https://github.com/settings/tokens/new?scopes=gist&description=A%20Slice%20of%20Life%20Sync';

function SyncCard() {
  const { toast } = useFx();
  const [cfg, setCfg] = useState(getSyncConfig);
  const [token, setToken] = useState('');
  const [pass, setPass] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (next) => {
    setBusy(true);
    try {
      if (next) setSyncConfig(next);
      const r = await syncNow();
      toast(`Abgeglichen: ${r.cases} Akten auf allen Geräten`);
      setToken(''); setPass('');
    } catch (e) {
      toast(e.message);
      if (next && !getSyncConfig()?.gistId && !getSyncConfig()?.lastSync) setSyncConfig(null);
    } finally { setBusy(false); setCfg(getSyncConfig()); }
  };
  if (!cfg) return (
    <section className="card">
      <h2>Geräte verbinden</h2>
      <p className="muted small">Gleicht deine Akten zwischen Handy und PC ab. Die Daten werden auf dem Gerät mit deinem Passwort verschlüsselt und in einem geheimen Gist in deinem GitHub-Konto abgelegt. Kostenlos, ohne Server.</p>
      <ol className="muted small steps-list">
        <li><a href={TOKEN_URL} target="_blank" rel="noreferrer">Token bei GitHub erstellen</a>: nur das Häkchen „gist“, Ablaufdatum nach Wunsch, dann „Generate token“.</li>
        <li>Token hier einfügen und ein eigenes Sync-Passwort ausdenken.</li>
        <li>Auf dem zweiten Gerät denselben Token und dasselbe Passwort eingeben.</li>
      </ol>
      <label className="field"><span>GitHub-Token</span><input type="password" autoComplete="off" value={token} onChange={e => setToken(e.target.value.trim())} placeholder="ghp_…" /></label>
      <label className="field"><span>Sync-Passwort (mind. 8 Zeichen)</span><input type="password" autoComplete="new-password" value={pass} onChange={e => setPass(e.target.value)} /></label>
      <button className="btn primary" disabled={busy || token.length < 20 || pass.length < 8} onClick={() => run({ token, pass })}><Icon name="RefreshCw" /> {busy ? 'Verbinde …' : 'Verbinden und abgleichen'}</button>
      <p className="muted small">Das Passwort kann niemand zurücksetzen. Ohne es lassen sich die Daten im Gist nicht lesen, auch nicht von GitHub.</p>
    </section>
  );
  return (
    <section className="card">
      <h2>Geräte verbinden</h2>
      <p className="small">{cfg.lastSync ? `Zuletzt abgeglichen: ${new Date(cfg.lastSync).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })}` : 'Noch nicht abgeglichen.'}</p>
      {cfg.lastError && <p className="small warn-text">Letzter Versuch: {cfg.lastError}</p>}
      <p className="muted small">Die App gleicht automatisch beim Start und kurz nach jeder Änderung ab.</p>
      <div className="row">
        <button className="btn primary" disabled={busy} onClick={() => run()}><Icon name="RefreshCw" /> {busy ? 'Gleiche ab …' : 'Jetzt abgleichen'}</button>
        <button className="btn ghost" onClick={() => { setSyncConfig(null); setCfg(null); toast('Sync auf diesem Gerät getrennt'); }}>Trennen</button>
      </div>
    </section>
  );
}

export default function Mehr({ settings, install }) {
  const { toast } = useFx();
  const [confirmWipe, setConfirmWipe] = useState(false);
  const [persisted, setPersisted] = useState(null);

  const onFile = async e => {
    const f = e.target.files && e.target.files[0]; e.target.value = '';
    if (!f) return;
    try {
      const r = await importAll(await f.text());
      toast(r.kind === 'old' ? `${r.cases} Einträge aus der alten LebenPlaner-App übernommen` : `Backup wiederhergestellt (${r.cases} Akten)`);
    } catch { toast('Diese Datei konnte nicht gelesen werden.'); }
  };

  return (
    <div className="view">
      <div className="page-head"><div><div className="kicker">A Slice of Life</div><h1>Einstellungen</h1></div></div>

      <section className="card">
        <h2>Profil</h2>
        <label className="field"><span>Dein Name im Revier</span><input defaultValue={settings.name} key={settings.name} onBlur={e => { if (e.target.value !== settings.name) saveSettings({ name: e.target.value.trim() }); }} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }} placeholder="z. B. Alex" /></label>
        <label className="toggle"><input type="checkbox" checked={settings.voice} onChange={e => saveSettings({ voice: e.target.checked })} /> Innere Stimme anzeigen</label>
        <label className="toggle"><input type="checkbox" checked={settings.sound} onChange={e => saveSettings({ sound: e.target.checked })} /> Klänge (Stempel, Funk, Beförderung)</label>
        <label className="toggle"><input type="checkbox" checked={settings.vibrate} onChange={e => saveSettings({ vibrate: e.target.checked })} /> Vibration beim Abschließen</label>
        <label className="field inline"><span>Darstellung der Karte</span>
          <select value={settings.cityMode || 'auto'} onChange={e => saveSettings({ cityMode: e.target.value })}>{MODES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        </label>
        <label className="field inline"><span>Fälle auf dem Whiteboard</span>
          <select value={settings.briefingSize} onChange={e => saveSettings({ briefingSize: Number(e.target.value) })}>{[3, 4, 5, 7, 10].map(n => <option key={n} value={n}>{n}</option>)}</select>
        </label>
      </section>

      {install && (
        <section className="card">
          <h2>Als App installieren</h2>
          <p className="muted small">Dann startet A Slice of Life wie eine normale App und funktioniert offline.</p>
          <button className="btn primary" onClick={install}><Icon name="Download" /> Installieren</button>
        </section>
      )}

      <SyncCard />

      <section className="card">
        <h2>Daten und Backup</h2>
        <p className="muted small">Alles liegt nur auf diesem Gerät, in der Datenbank deines Browsers. Mach regelmäßig ein Backup, z. B. in iCloud Drive.</p>
        <div className="col">
          <button className="btn primary" onClick={async () => { download(`a-slice-of-life-${today()}.json`, await exportAll()); toast('Backup heruntergeladen'); }}><Icon name="DatabaseBackup" /> Backup herunterladen</button>
          <label className="btn"><Icon name="FileUp" /> Backup oder alte LebenPlaner-Datei laden<input type="file" accept=".json,application/json" hidden onChange={onFile} /></label>
          <button className="btn ghost" onClick={async () => setPersisted(await requestPersist())}><Icon name="ShieldCheck" /> Speicher dauerhaft schützen</button>
          {persisted !== null && <small className="muted">{persisted ? 'Der Browser löscht deine Daten nicht automatisch.' : 'Der Browser hat das abgelehnt. Installiere die App oder mach regelmäßig Backups.'}</small>}
        </div>
        <p className="muted small">Die alte App: Dort unter „Daten & Backup“ ein Komplett-Backup (.json) speichern und hier laden. Aufgaben, Ziele und Gewohnheiten werden zu Akten.</p>
      </section>

      <section className="card">
        <h2>Beispielfälle</h2>
        <p className="muted small">Lädt ein Dutzend Beispielakten zum Ausprobieren. Deine eigenen Akten bleiben erhalten.</p>
        <button className="btn" onClick={async () => { await loadDemo(); toast('Beispielfälle geladen'); }}><Icon name="FolderPlus" /> Beispielfälle laden</button>
      </section>

      <section className="card danger-zone">
        <h2>Alles löschen</h2>
        <p className="muted small">Löscht nur dieses Gerät und trennt den Sync. Verbundene Geräte und das Gist behalten ihre Daten.</p>
        {!confirmWipe
          ? <button className="btn danger" onClick={() => setConfirmWipe(true)}><Icon name="Trash2" /> Alle Daten löschen</button>
          : <div className="row"><span className="grow small">Wirklich alles löschen? Ohne Backup ist es weg.</span><button className="btn danger" onClick={async () => { await wipeAll(); setConfirmWipe(false); toast('Alle Daten gelöscht'); }}>Ja, löschen</button><button className="btn" onClick={() => setConfirmWipe(false)}>Abbrechen</button></div>}
      </section>

      <p className="muted small center">A Slice of Life · Version 0.5 · für den privaten Gebrauch</p>
    </div>
  );
}

