import { useState } from 'react';
import { Icon, useFx } from '../components/ui.jsx';
import { saveSettings, exportAll, importAll, wipeAll, loadDemo, requestPersist } from '../db.js';
import { today } from '../logic/dates.js';
import { AGENCY } from '../logic/world.js';

const download = (name, text) => {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
};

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
      <div className="page-head"><div><div className="kicker">{AGENCY.short}</div><h1>Einstellungen</h1></div></div>

      <section className="card">
        <h2>Profil</h2>
        <label className="field"><span>Dein Name im Revier</span><input defaultValue={settings.name} key={settings.name} onBlur={e => { if (e.target.value !== settings.name) saveSettings({ name: e.target.value.trim() }); }} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }} placeholder="z. B. Alex" /></label>
        <label className="toggle"><input type="checkbox" checked={settings.voice} onChange={e => saveSettings({ voice: e.target.checked })} /> Innere Stimme anzeigen</label>
        <label className="toggle"><input type="checkbox" checked={settings.sound} onChange={e => saveSettings({ sound: e.target.checked })} /> Klänge (Stempel, Funk, Beförderung)</label>
        <label className="toggle"><input type="checkbox" checked={settings.vibrate} onChange={e => saveSettings({ vibrate: e.target.checked })} /> Vibration beim Abschließen</label>
        <label className="field inline"><span>Fälle auf dem Whiteboard</span>
          <select value={settings.briefingSize} onChange={e => saveSettings({ briefingSize: Number(e.target.value) })}>{[3, 4, 5, 7, 10].map(n => <option key={n} value={n}>{n}</option>)}</select>
        </label>
      </section>

      {install && (
        <section className="card">
          <h2>Als App installieren</h2>
          <p className="muted small">Dann startet der LebenPlaner wie eine normale App und funktioniert offline.</p>
          <button className="btn primary" onClick={install}><Icon name="Download" /> Installieren</button>
        </section>
      )}

      <section className="card">
        <h2>Daten und Backup</h2>
        <p className="muted small">Alles liegt nur auf diesem Gerät, in der Datenbank deines Browsers. Mach regelmäßig ein Backup, z. B. in iCloud Drive.</p>
        <div className="col">
          <button className="btn primary" onClick={async () => { download(`lebensplaner-ccpd-${today()}.json`, await exportAll()); toast('Backup heruntergeladen'); }}><Icon name="DatabaseBackup" /> Backup herunterladen</button>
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
        {!confirmWipe
          ? <button className="btn danger" onClick={() => setConfirmWipe(true)}><Icon name="Trash2" /> Alle Daten löschen</button>
          : <div className="row"><span className="grow small">Wirklich alles löschen? Ohne Backup ist es weg.</span><button className="btn danger" onClick={async () => { await wipeAll(); setConfirmWipe(false); toast('Alle Daten gelöscht'); }}>Ja, löschen</button><button className="btn" onClick={() => setConfirmWipe(false)}>Abbrechen</button></div>}
      </section>

      <p className="muted small center">LebenPlaner · {AGENCY.long} · Version 0.1 (Phase 1)<br />Alle Figuren und die Behörde sind frei erfunden.</p>
    </div>
  );
}

