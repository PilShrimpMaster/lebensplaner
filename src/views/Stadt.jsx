import { useMemo, useState, useCallback, useEffect, useRef, lazy, Suspense } from 'react';
import { Icon, Bar } from '../components/ui.jsx';
import CaseCard from '../components/CaseCard.jsx';
import { PLACES, AREAS } from '../logic/world.js';
import { summarize, isDue, isOverdue, briefingOrder } from '../logic/game.js';
import { timeOfDay } from '../logic/voice.js';
import { neglect, hasWebGL, w } from '../three/world3d.js';
import { saveSettings } from '../db.js';
import { UNLOCKS } from '../logic/unlocks.js';

const City3D = lazy(() => import('../three/City3D.jsx'));

/** Welche offenen Fälle gehören zu einem Ort? */
function PlacePanel({ place, placeCases, onClose, onOpen, openArea }) {
  return (
    <section className="place-panel" style={{ '--c': place.area ? AREAS[place.area].color : place.id === 'glades' ? '#7ed957' : '#ffe066' }}>
      <div className="sec-head">
        <h2>{place.name} <span className="muted small">· {place.sub}</span></h2>
        <button className="icon-btn" onClick={onClose} aria-label="Ort schließen"><Icon name="X" /></button>
      </div>
      {placeCases.length === 0
        ? <div className="empty"><p>Hier ist gerade alles ruhig.</p></div>
        : <div className="list">{placeCases.map(c => <CaseCard key={c.id} c={c} onOpen={onOpen} compact />)}</div>}
      {place.area && (place.id === 'hq' ? ['arbeit', 'schule'] : [place.area]).map(k => <button key={k} className="btn ghost sm" onClick={() => openArea(k)}>Alle Akten: {AREAS[k].label}</button>)}
    </section>
  );
}

export function casesForPlace(p, cases) {
  const open = cases.filter(c => c.status === 'open');
  if (p.id === 'glades') return open.filter(c => c.file === 'privat' && (c.type === 'ziel' || c.type === 'gross'));
  if (p.id === 'port') return open.filter(c => c.type === 'sonder');
  if (p.id === 'hq') return open.filter(c => (c.area === 'arbeit' || c.area === 'schule') && c.type !== 'sonder' && !(c.file === 'privat' && c.type === 'ziel'));
  if (p.id === 'grove') return open.filter(c => c.area === 'privat' && c.type !== 'ziel');
  return open.filter(c => c.area === p.area && c.type !== 'sonder' && !(c.file === 'privat' && c.type === 'ziel'));
}

function Map2D({ stats, sum, onSelect, selected }) {
  const tod = timeOfDay();
  return (
    <div className={'map tod-' + tod}>
      <svg viewBox="0 0 400 300" role="img" aria-label="Karte von Miami mit deinen Orten">
        <defs>
          <linearGradient id="water" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="var(--water1)" /><stop offset="1" stopColor="var(--water2)" /></linearGradient>
          <filter id="glow"><feGaussianBlur stdDeviation="2.5" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        <rect width="400" height="300" fill="url(#water)" />
        <path d="M0 0 H258 C250 50 262 100 252 150 C244 195 256 240 240 300 H0 Z" fill="var(--land)" />
        <path d="M0 50 C30 62 62 56 86 84 C96 140 78 200 88 262 L0 300 Z" fill="var(--glades)" opacity=".85" />
        <path d="M334 0 C344 60 352 130 346 196 L362 196 C370 120 358 50 350 0 Z" fill="var(--land)" />
        <path d="M300 236 C316 226 338 234 340 250 C336 266 308 268 300 254 Z" fill="var(--land)" />
        <rect x="270" y="120" width="34" height="12" rx="4" fill="var(--land)" />
        <g stroke="var(--bridge)" strokeWidth="1.5" strokeDasharray="3 3"><path d="M240 82 L338 76" /><path d="M248 225 L304 244" /></g>
        {PLACES.map(p => {
          const st = stats[p.id]; const color = p.area ? AREAS[p.area].color : p.id === 'glades' ? '#7ed957' : '#ffe066';
          const lvl = p.area ? sum.areaLevels[p.area].level : null;
          return (
            <g key={p.id} className={'pin' + (selected === p.id ? ' on' : '')} tabIndex={0} role="button" aria-label={`${p.name}: ${st.open} offen`} onClick={() => onSelect(p.id)} onKeyDown={e => { if (e.key === 'Enter') onSelect(p.id); }}>
              <circle cx={p.x} cy={p.y} r={st.over ? 11 : 9} fill={color} opacity=".25" filter="url(#glow)" className={st.over ? 'pulse' : ''} />
              <circle cx={p.x} cy={p.y} r="5" fill={color} filter="url(#glow)" />
              <text x={p.x} y={p.y - 12} textAnchor="middle" className="pin-name">{p.name}</text>
              <text x={p.x} y={p.y + 17} textAnchor="middle" className="pin-sub">{st.due ? `${st.due} fällig` : p.sub}{lvl ? ` · Rang ${lvl}` : ''}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

const MODES = [['auto', '3D'], ['low', '3D sparsam'], ['2d', 'Karte']];

export default function Stadt({ cases, log, settings, onOpen, openArea }) {
  const [selected, setSelected] = useState(null);
  const webgl = useMemo(hasWebGL, []);
  const mode = settings.cityMode || 'auto';
  const use3d = webgl && mode !== '2d';
  const sum = useMemo(() => summarize(log), [log]);
  const unlocked = useMemo(() => new Set(UNLOCKS.map(u => u.id)), []); // alles von Anfang an frei
  const [drive, setDrive] = useState(null);
  // Vollbild: echtes Vollbild, wo der Browser es kann, sonst füllt die Karte das ganze Fenster
  const wrapRef = useRef(null);
  const [full, setFull] = useState(false);
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  const leaveFull = useCallback(() => {
    setFull(false);
    if (fsEl()) (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch?.(() => {});
  }, []);
  const toggleFull = () => {
    if (full) return leaveFull();
    setFull(true);
    const el = wrapRef.current, req = el && (el.requestFullscreen || el.webkitRequestFullscreen);
    if (req) try { req.call(el)?.catch?.(() => {}); } catch { /* nur Fenster-Vollbild */ }
  };
  useEffect(() => {
    const onChange = () => { if (!fsEl()) setFull(false); };
    const onKey = e => { if (e.key === 'Escape' && !fsEl()) setFull(false); };
    document.addEventListener('fullscreenchange', onChange); document.addEventListener('webkitfullscreenchange', onChange); window.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('fullscreenchange', onChange); document.removeEventListener('webkitfullscreenchange', onChange); window.removeEventListener('keydown', onKey); };
  }, []);
  const openCase = c => { if (full) leaveFull(); onOpen(c); };
  const exitDrive = useCallback(() => setDrive(null), []);

  const { stats, storms, alarm, glow } = useMemo(() => {
    const stats = {};
    for (const p of PLACES) {
      const mine = casesForPlace(p, cases);
      stats[p.id] = { open: mine.length, due: mine.filter(c => isDue(c)).length, over: mine.filter(c => isOverdue(c)).length };
    }
    const n = neglect(cases, log);
    const at = { arbeit: 'hq', schule: 'hq', privat: 'grove', sport: 'stadium', gesundheit: 'key', freundin: 'freundin' };
    const storms = Object.entries(n).filter(([, v]) => v > 0.25).map(([area, level]) => {
      const p = PLACES.find(x => x.id === at[area]); return { id: area, level, pos: w(p.x, p.y) };
    });
    const alarm = cases.some(c => c.file === 'offiziell' && isOverdue(c));
    const glow = cases.some(c => c.status === 'open' && c.file === 'privat' && (c.type === 'ziel' || c.type === 'gross'));
    return { stats, storms, alarm, glow };
  }, [cases, log]);

  const place = selected ? PLACES.find(p => p.id === selected) : null;
  const placeCases = place ? [...casesForPlace(place, cases)].sort((a, b) => briefingOrder(a, b)) : [];
  const stormNames = storms.map(s => AREAS[s.id].label);

  return (
    <div className="view stadt">
      <div className="page-head">
        <div><div className="kicker">Revier</div><h1>Miami</h1></div>
        {webgl && <div className="seg" role="group" aria-label="Darstellung">
          {MODES.map(([k, l]) => <button key={k} className={mode === k ? 'on' : ''} onClick={() => saveSettings({ cityMode: k })}>{l}</button>)}
        </div>}
      </div>

      <div ref={wrapRef} className={'city-wrap' + (full ? ' full' : '')}>
      <button className="icon-btn city-full-btn" onClick={toggleFull} aria-label={full ? 'Vollbild beenden' : 'Karte im Vollbild'} title={full ? 'Vollbild beenden' : 'Vollbild'}><Icon name={full ? 'Minimize2' : 'Maximize2'} /></button>
      {use3d ? (
        <Suspense fallback={<div className="city3d loading-city">Die Stadt wird aufgebaut …</div>}>
          <City3D stats={stats} selected={selected} onSelect={setSelected} storms={storms} alarm={alarm} glow={glow} quality={mode === 'low' ? 'low' : 'auto'} unlocked={unlocked} drive={drive} onExitDrive={exitDrive} />
        </Suspense>
      ) : <Map2D stats={stats} sum={sum} onSelect={setSelected} selected={selected} />}

      {use3d && (
        <div className="drive-bar">
          {[['scooter', 'Bike', 'Roller fahren'], ['boat', 'Ship', 'Boot fahren']].map(([k, icon, label]) => {
            return drive === k
              ? <button key={k} className="btn sm" onClick={exitDrive}><Icon name="LogOut" /> Aussteigen</button>
              : <button key={k} className="btn sm" onClick={() => { setSelected(null); setDrive(k); }}><Icon name={icon} /> {label}</button>;
          })}
        </div>
      )}

      {full && place && <PlacePanel place={place} placeCases={placeCases} onClose={() => setSelected(null)} onOpen={openCase} openArea={k => { leaveFull(); openArea(k); }} />}
      </div>

      <p className="muted small">
        {drive ? 'Fahren mit den Pfeiltasten oder W A S D, auf dem Handy mit den Knöpfen. Fahr zu einem Ort, um seine Akten zu sehen.' : use3d ? 'Ziehen dreht die Stadt, zwei Finger zoomen. Tipp auf einen Ort zeigt seine Fälle.' : webgl ? 'Sparsame Kartenansicht.' : 'Dein Gerät unterstützt kein 3D, deshalb siehst du die Karte.'}
        {stormNames.length > 0 && <> Über {stormNames.join(', ')} ziehen Wolken auf: Dort liegt etwas zu lange.</>}
      </p>

      {!full && place && <PlacePanel place={place} placeCases={placeCases} onClose={() => setSelected(null)} onOpen={onOpen} openArea={openArea} />}

      <section>
        <div className="sec-head"><h2>Ortsränge</h2></div>
        <div className="areas">
          {Object.entries(AREAS).map(([k, a]) => {
            const L = sum.areaLevels[k];
            return (
              <button key={k} className="area-card" style={{ '--c': a.color }} onClick={() => openArea(k)}>
                <div className="area-top"><Icon name={a.icon} /><b>{a.label}</b><span className="muted">{a.place}</span></div>
                <div className="area-lvl">Rang {L.level}{L.level >= 10 ? ' (max.)' : ''}</div>
                <Bar pct={L.pct} color={a.color} />
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
