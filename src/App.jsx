import { setSoundEnabled, playRadio } from './logic/sound.js';
import { startAutoSync } from './sync.js';
import { useEffect, useState, useCallback } from 'react';
import { Icon, Sheet, useFx } from './components/ui.jsx';
import CaseSheet from './components/CaseSheet.jsx';
import QuickAdd from './components/QuickAdd.jsx';
import Briefing from './views/Briefing.jsx';
import Akten from './views/Akten.jsx';
import Stadt, { PlaceWindow } from './views/Stadt.jsx';
import Laufbahn from './views/Laufbahn.jsx';
import Mehr from './views/Mehr.jsx';
import { useCases, useLog, useSettings } from './hooks.js';
import { saveSettings, loadDemo, requestPersist } from './db.js';
import { AGENCY } from './logic/world.js';

// Die Karte ist immer offen; diese Bereiche öffnen sich als Fenster darüber
const NAV = [
  ['briefing', 'Briefing', 'ClipboardList'],
  ['akten', 'Akten', 'FolderOpen'],
  ['laufbahn', 'Laufbahn', 'BadgeInfo'],
  ['mehr', 'Einstellungen', 'Settings'],
];

function useInstallPrompt() {
  const [evt, setEvt] = useState(null);
  useEffect(() => {
    const h = e => { e.preventDefault(); setEvt(e); };
    window.addEventListener('beforeinstallprompt', h);
    return () => window.removeEventListener('beforeinstallprompt', h);
  }, []);
  return evt ? async () => { evt.prompt(); await evt.userChoice; setEvt(null); } : null;
}

function Onboarding({ onDone }) {
  const [name, setName] = useState('');
  const finish = async demo => {
    await saveSettings({ name: name.trim(), onboarded: true });
    if (demo) await loadDemo();
    requestPersist();
    onDone();
  };
  return (
    <Sheet open onClose={() => finish(false)} title={`Willkommen beim ${AGENCY.short}`}>
      <div className="onboard">
        <p className="typewriter">Dein erster Tag als Forensik-Analyst beim {AGENCY.long}, Miami.</p>
        <p>Deine Aufgaben sind hier <b>Fälle</b>. Pflichtaufgaben aus Schule und Arbeit landen in den <b>offiziellen Akten</b>. Deine persönlichen Ziele in Sport, Gesundheit und Privatleben verfolgst du als <b>private Ermittlungen</b>. Jeden Morgen gibt es ein Briefing mit den Fällen des Tages.</p>
        <p className="muted small">Alles bleibt auf diesem Gerät. Kein Konto, kein Abo.</p>
        <label className="field"><span>Wie sollen dich die Kollegen nennen?</span><input autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="Dein Vorname" /></label>
        <div className="col">
          <button className="btn primary" onClick={() => finish(true)}><Icon name="FolderPlus" /> Mit Beispielfällen starten</button>
          <button className="btn" onClick={() => finish(false)}>Leer starten</button>
        </div>
      </div>
    </Sheet>
  );
}

export default function App() {
  const cases = useCases();
  const log = useLog();
  const settings = useSettings();
  // Offenes Fenster über der Karte: ein Bereich aus NAV, ein Ort ('place:<id>') oder keins (null)
  const [view, setView] = useState(() => (NAV.some(n => n[0] === location.hash.slice(1)) ? location.hash.slice(1) : null));
  const [editing, setEditing] = useState(null);
  const [quick, setQuick] = useState(false);
  const [filter, setFilter] = useState({ tab: 'offiziell', area: null });
  const [onboardSeen, setOnboardSeen] = useState(false);
  const install = useInstallPrompt();
  const { toast } = useFx();

  useEffect(() => { startAutoSync(); }, []);
  useEffect(() => { setSoundEnabled(settings.sound !== false); }, [settings.sound]);
  const go = useCallback(v => {
    if (v === 'briefing') playRadio();
    setView(v);
    history.replaceState(null, '', v && !v.startsWith('place:') ? '#' + v : location.pathname + location.search);
  }, []);
  const selectPlace = useCallback(id => go(id ? 'place:' + id : null), [go]);
  const openArea = (area, tab) => { setFilter({ tab: tab || 'alle', area: area || null }); go('akten'); };

  useEffect(() => {
    const k = e => {
      if (e.target.closest('input,textarea,select')) return;
      if (e.key === 'n' && !e.metaKey && !e.ctrlKey) { e.preventDefault(); setQuick(true); }
      if (e.key === 'Escape' && !document.querySelector('.sheet-wrap')) setView(v => (v ? null : v));
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);

  useEffect(() => { const h = () => toast('Neue Version installiert.'); window.addEventListener('lp-updated', h); return () => window.removeEventListener('lp-updated', h); }, [toast]);

  if (!cases || !log) return <div className="loading">Lade Akten …</div>;
  const showOnboarding = !settings.onboarded && !onboardSeen && cases.length === 0;
  const props = { cases, log, settings, onOpen: setEditing, onAdd: () => setQuick(true), go };

  const place = view && view.startsWith('place:') ? view.slice(6) : null;
  const panel = view && !place ? NAV.find(n => n[0] === view) : null;

  return (
    <div className="app world">
      <Stadt {...props} selected={place} onSelect={selectPlace} />
      <div className="brand-float"><span className="brand-name">A Slice of Life</span></div>

      {(panel || place) && (
        <section className={'win' + (place ? ' win-place' : '')} role="dialog" aria-label={panel ? panel[1] : 'Ort'}>
          <button className="icon-btn win-close" onClick={() => go(null)} aria-label="Fenster schließen"><Icon name="X" /></button>
          <div className="win-body">
            {view === 'briefing' && <Briefing {...props} />}
            {view === 'akten' && <Akten {...props} filter={filter} setFilter={setFilter} />}
            {view === 'laufbahn' && <Laufbahn {...props} />}
            {view === 'mehr' && <Mehr {...props} install={install} />}
            {place && <PlaceWindow id={place} cases={cases} onOpen={setEditing} openArea={openArea} />}
          </div>
        </section>
      )}

      <nav className="menu" aria-label="Menü">
        {NAV.map(([k, l, i]) => (
          <button key={k} className={view === k ? 'on' : ''} aria-current={view === k ? 'page' : undefined} onClick={() => go(view === k ? null : k)}>
            <Icon name={i} size={20} /><span>{l}</span>
          </button>
        ))}
      </nav>
      <button className="fab" onClick={() => setQuick(true)} aria-label="Neuer Fall (Taste N)"><Icon name="Plus" size={26} /></button>

      <QuickAdd open={quick} onClose={() => setQuick(false)} onDetails={p => { setQuick(false); setEditing({ ...p }); }} />
      {editing && <CaseSheet value={editing} onClose={() => setEditing(null)} />}
      {showOnboarding && <Onboarding onDone={() => setOnboardSeen(true)} />}
    </div>
  );
}
