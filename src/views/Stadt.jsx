import { useMemo } from 'react';
import { Icon, Bar } from '../components/ui.jsx';
import { PLACES, AREAS } from '../logic/world.js';
import { summarize, isDue, isOverdue } from '../logic/game.js';
import { timeOfDay } from '../logic/voice.js';

// 2D-Stadtkarte als Vorstufe der 3D-Welt (Phase 2)
export default function Stadt({ cases, log, openArea }) {
  const sum = useMemo(() => summarize(log), [log]);
  const stats = useMemo(() => {
    const s = {};
    for (const p of PLACES) {
      const mine = cases.filter(c => c.status === 'open' && (p.area ? c.area === p.area && (p.id !== 'glades') : p.id === 'glades' ? c.file === 'privat' && c.type === 'ziel' : c.type === 'sonder'));
      s[p.id] = { open: mine.length, due: mine.filter(c => isDue(c)).length, over: mine.filter(c => isOverdue(c)).length };
    }
    return s;
  }, [cases]);
  const tod = timeOfDay();

  const click = p => openArea(p.area, p.id === 'glades' ? 'privat' : null);

  return (
    <div className="view">
      <div className="page-head"><div><div className="kicker">Revier</div><h1>Miami</h1></div></div>
      <div className={'map tod-' + tod}>
        <svg viewBox="0 0 400 300" role="img" aria-label="Karte von Miami mit deinen Orten">
          <defs>
            <linearGradient id="water" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="var(--water1)" /><stop offset="1" stopColor="var(--water2)" /></linearGradient>
            <filter id="glow"><feGaussianBlur stdDeviation="2.5" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
          </defs>
          <rect width="400" height="300" fill="url(#water)" />
          {/* Festland */}
          <path d="M0 0 H258 C250 50 262 100 252 150 C244 195 256 240 240 300 H0 Z" fill="var(--land)" />
          {/* Everglades */}
          <path d="M0 50 C30 62 62 56 86 84 C96 140 78 200 88 262 L0 300 Z" fill="var(--glades)" opacity=".85" />
          {/* Miami Beach */}
          <path d="M334 0 C344 60 352 130 346 196 L362 196 C370 120 358 50 350 0 Z" fill="var(--land)" />
          {/* Key Biscayne */}
          <path d="M300 236 C316 226 338 234 340 250 C336 266 308 268 300 254 Z" fill="var(--land)" />
          {/* Hafen-Insel */}
          <rect x="270" y="120" width="34" height="12" rx="4" fill="var(--land)" />
          {/* Brücken */}
          <g stroke="var(--bridge)" strokeWidth="1.5" strokeDasharray="3 3">
            <path d="M240 82 L338 76" /><path d="M248 225 L304 244" />
          </g>
          {PLACES.map(p => {
            const st = stats[p.id]; const color = p.area ? AREAS[p.area].color : p.id === 'glades' ? '#7ed957' : '#ffe066';
            const lvl = p.area ? sum.areaLevels[p.area].level : null;
            return (
              <g key={p.id} className="pin" tabIndex={0} role="button" aria-label={`${p.name}: ${st.open} offen`} onClick={() => click(p)} onKeyDown={e => { if (e.key === 'Enter') click(p); }}>
                <circle cx={p.x} cy={p.y} r={st.over ? 11 : 9} fill={color} opacity=".25" filter="url(#glow)" className={st.over ? 'pulse' : ''} />
                <circle cx={p.x} cy={p.y} r="5" fill={color} filter="url(#glow)" />
                <text x={p.x} y={p.y - 12} textAnchor="middle" className="pin-name">{p.name}</text>
                <text x={p.x} y={p.y + 17} textAnchor="middle" className="pin-sub">{st.due ? `${st.due} fällig` : p.sub}{lvl ? ` · Rang ${lvl}` : ''}</text>
              </g>
            );
          })}
        </svg>
      </div>
      <p className="muted small">Tipp auf einen Ort zeigt seine Akten. In Phase 2 wird diese Karte zur begehbaren 3D-Stadt.</p>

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
