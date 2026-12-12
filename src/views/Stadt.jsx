import { useMemo, useState, useCallback, useEffect, lazy, Suspense } from 'react';
import { Icon } from '../components/ui.jsx';
import CaseCard from '../components/CaseCard.jsx';
import { PLACES, AREAS } from '../logic/world.js';
import { summarize, isDue, isOverdue, briefingOrder } from '../logic/game.js';
import { timeOfDay } from '../logic/voice.js';
import { neglect, hasWebGL, w } from '../three/world3d.js';
import { UNLOCKS } from '../logic/unlocks.js';

const City3D = lazy(() => import('../three/City3D.jsx'));

/** Welche offenen Fälle gehören zu einem Ort? */
function PlacePanel({ place, placeCases, onOpen, openArea }) {
  return (
    <section className="place-panel" style={{ '--c': place.area ? AREAS[place.area].color : place.id === 'glades' ? '#7ed957' : '#ffe066' }}>
      <div className="sec-head">
        <h2>{place.name} <span className="muted small">· {place.sub}</span></h2>
      </div>
      {placeCases.length === 0
        ? <div className="empty"><p>Hier ist gerade alles ruhig.</p></div>
        : <div className="list">{placeCases.map(c => <CaseCard key={c.id} c={c} onOpen={onOpen} compact />)}</div>}
      {place.area && (place.id === 'hq' ? ['arbeit', 'schule'] : place.id === 'stadium' ? ['sport', 'gesundheit'] : [place.area]).map(k => <button key={k} className="btn ghost sm" onClick={() => openArea(k)}>Alle Akten: {AREAS[k].label}</button>)}
    </section>
  );
}

export function casesForPlace(p, cases) {
  const open = cases.filter(c => c.status === 'open');
  if (p.id === 'glades') return open.filter(c => c.file === 'privat' && (c.type === 'ziel' || c.type === 'gross'));
  if (p.id === 'port') return open.filter(c => c.type === 'sonder');
  if (p.id === 'hq') return open.filter(c => (c.area === 'arbeit' || c.area === 'schule') && c.type !== 'sonder' && !(c.file === 'privat' && c.type === 'ziel'));
  if (p.id === 'grove') return open.filter(c => c.area === 'privat' && c.type !== 'ziel');
  if (p.id === 'stadium') return open.filter(c => (c.area === 'sport' || c.area === 'gesundheit') && c.type !== 'sonder' && !(c.file === 'privat' && c.type === 'ziel'));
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

/** Fenster eines Orts über der Karte (Police Station, Wohnung, Rita …) */
export function PlaceWindow({ id, cases, onOpen, openArea }) {
  const place = PLACES.find(p => p.id === id); if (!place) return null;
  const placeCases = [...casesForPlace(place, cases)].sort((a, b) => briefingOrder(a, b));
  return <PlacePanel place={place} placeCases={placeCases} onOpen={onOpen} openArea={openArea} />;
}

/** Die Karte: füllt immer den ganzen Bildschirm, alles andere liegt als Fenster darüber */
export default function Stadt({ cases, log, settings, selected, onSelect }) {
  const webgl = useMemo(hasWebGL, []);
  const mode = settings.cityMode || 'auto';
  const use3d = webgl && mode !== '2d';
  const sum = useMemo(() => summarize(log), [log]);
  const unlocked = useMemo(() => new Set(UNLOCKS.map(u => u.id)), []); // alles von Anfang an frei
  const [drive, setDrive] = useState(null);
  const exitDrive = useCallback(() => setDrive(null), []);
  // Echtes Vollbild (blendet die Browserleisten aus), wo der Browser es erlaubt
  const [fs, setFs] = useState(false);
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  useEffect(() => {
    const h = () => setFs(!!fsEl());
    document.addEventListener('fullscreenchange', h); document.addEventListener('webkitfullscreenchange', h);
    return () => { document.removeEventListener('fullscreenchange', h); document.removeEventListener('webkitfullscreenchange', h); };
  }, []);
  const el = typeof document !== 'undefined' ? document.documentElement : null;
  const canFs = !!(el && (el.requestFullscreen || el.webkitRequestFullscreen));
  const toggleFs = () => {
    try {
      if (fsEl()) (document.exitFullscreen || document.webkitExitFullscreen).call(document)?.catch?.(() => {});
      else (el.requestFullscreen || el.webkitRequestFullscreen).call(el)?.catch?.(() => {});
    } catch { /* nicht erlaubt */ }
  };

  const { stats, storms, alarm, glow } = useMemo(() => {
    const stats = {};
    for (const p of PLACES) {
      const mine = casesForPlace(p, cases);
      stats[p.id] = { open: mine.length, due: mine.filter(c => isDue(c)).length, over: mine.filter(c => isOverdue(c)).length };
    }
    const n = neglect(cases, log);
    const at = { arbeit: 'hq', schule: 'hq', privat: 'grove', sport: 'stadium', gesundheit: 'stadium', freundin: 'freundin', freizeit: 'beach' };
    const storms = Object.entries(n).filter(([, v]) => v > 0.25).map(([area, level]) => {
      const p = PLACES.find(x => x.id === at[area]); return { id: area, level, pos: w(p.x, p.y) };
    });
    const alarm = cases.some(c => c.file === 'offiziell' && isOverdue(c));
    const glow = cases.some(c => c.status === 'open' && c.file === 'privat' && (c.type === 'ziel' || c.type === 'gross'));
    return { stats, storms, alarm, glow };
  }, [cases, log]);

  return (
    <div className="city-wrap world-map">
      {use3d ? (
        <Suspense fallback={<div className="city3d loading-city">Die Stadt wird aufgebaut …</div>}>
          <City3D stats={stats} selected={selected} onSelect={onSelect} storms={storms} alarm={alarm} glow={glow} quality={mode === 'low' ? 'low' : 'auto'} unlocked={unlocked} drive={drive} onExitDrive={exitDrive} />
        </Suspense>
      ) : <Map2D stats={stats} sum={sum} onSelect={onSelect} selected={selected} />}
      <div className="map-tools">
        {use3d && [['scooter', 'Bike', 'Roller'], ['boat', 'Ship', 'Boot']].map(([k, icon, label]) => (drive === k
          ? <button key={k} className="btn sm" onClick={exitDrive}><Icon name="LogOut" /> Aussteigen</button>
          : <button key={k} className="btn sm" onClick={() => { onSelect(null); setDrive(k); }}><Icon name={icon} /> {label}</button>))}
        {canFs && <button className="icon-btn" onClick={toggleFs} aria-label={fs ? 'Vollbild beenden' : 'Vollbild'} title={fs ? 'Vollbild beenden' : 'Vollbild'}><Icon name={fs ? 'Minimize2' : 'Maximize2'} /></button>}
      </div>
    </div>
  );
}
export { MODES };
