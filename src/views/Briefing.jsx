import { useMemo } from 'react';
import CaseCard from '../components/CaseCard.jsx';
import { Icon, Meter, Bar } from '../components/ui.jsx';
import { today, fmtLong, addDays } from '../logic/dates.js';
import { isDue, briefingOrder, suspicion, unrest, streak, summarize } from '../logic/game.js';
import { briefingLine, timeOfDay } from '../logic/voice.js';
import { AGENCY, COLLEAGUES } from '../logic/world.js';

const GREET = { morning: 'Guten Morgen', afternoon: 'Guten Tag', evening: 'Guten Abend', night: 'Noch wach' };

export default function Briefing({ cases, log, settings, onOpen, onAdd, go }) {
  const t = today();
  const data = useMemo(() => {
    const open = cases.filter(c => c.status === 'open');
    const due = open.filter(c => isDue(c, t)).sort((a, b) => briefingOrder(a, b, t));
    const officialDue = due.filter(c => c.file === 'offiziell');
    const privateDue = due.filter(c => c.file === 'privat');
    const longPrivate = open.filter(c => c.file === 'privat' && !c.due && (c.type === 'ziel' || (c.steps || []).length)).slice(0, 3);
    const doneToday = log.filter(e => e.date === t && e.kind === 'case').length;
    const donuts = Math.min(12, log.filter(e => e.date === addDays(t, -1) && (e.kind === 'case' || e.kind === 'step')).length);
    const sus = suspicion(cases, t), unr = unrest(cases, log, t), st = streak(log, t);
    return { due, officialDue, privateDue, longPrivate, doneToday, donuts, sus, unr, st, sum: summarize(log) };
  }, [cases, log, t]);

  const n = settings.briefingSize || 3;
  const priority = data.due.slice(0, n);
  const priorityIds = new Set(priority.map(c => c.id));
  const restOfficial = data.officialDue.filter(c => !priorityIds.has(c.id));
  const restPrivate = data.privateDue.filter(c => !priorityIds.has(c.id));
  const tod = timeOfDay();
  const voice = briefingLine({ t, due: data.due.length, done: data.doneToday, suspicion: data.sus, unrest: data.unr, streak: data.st });

  return (
    <div className="view briefing">
      <header className="hero">
        <div className="hero-sky" data-tod={tod} aria-hidden="true"><span className="sun" /><span className="skyline" /></div>
        <div className="hero-text">
          <div className="kicker">Miami Metro Police Station · Briefing-Raum</div>
          <h1>{GREET[tod]}{settings.name ? `, ${settings.name}` : ''}.</h1>
          <div className="muted">{fmtLong(t)}</div>
        </div>
      </header>

      {settings.voice && <blockquote className="voice"><Icon name="AudioLines" size={16} /> {voice}</blockquote>}

      <section className="stats">
        <button className="stat" onClick={() => go('laufbahn')}>
          <div className="stat-k">{data.sum.rank.title}</div>
          <div className="stat-v">Level {data.sum.level.level}</div>
          <Bar pct={data.sum.level.pct} color="var(--pink)" />
        </button>
        <div className="stat"><div className="stat-k">Serie</div><div className="stat-v">{data.st} {data.st === 1 ? 'Tag' : 'Tage'}</div><div className="muted small">heute {data.doneToday} erledigt</div></div>
        <div className="stat"><div className="stat-k">Donut-Box</div><div className="stat-v donuts" aria-label={`${data.donuts} Donuts`}>{data.donuts ? '🍩'.repeat(Math.min(6, data.donuts)) + (data.donuts > 6 ? ` +${data.donuts - 6}` : '') : 'leer'}</div><div className="muted small">für gestern</div></div>
      </section>

      <section className="meters">
        <Meter label="Verdachtsdruck" value={data.sus} color="linear-gradient(90deg,#ffb547,#ff4f5e)" hint="Steigt, wenn offizielle Fälle überfällig sind" />
        <Meter label="Innere Unruhe" value={data.unr} color="linear-gradient(90deg,#b18cff,#ff4f8b)" hint="Steigt, wenn private Ermittlungen liegen bleiben" />
      </section>
      {data.sus >= 50 && <p className="note"><Icon name="MessageSquareWarning" size={16} /> Sgt. James Doakes: „Deine offenen Akten stapeln sich. Mir entgeht nichts.“</p>}

      <section>
        <div className="sec-head"><h2>Whiteboard: Fälle des Tages</h2><span className="muted">{data.due.length} fällig</span></div>
        {priority.length === 0
          ? <div className="empty"><p>Keine fälligen Fälle. Leg los oder gönn dir eine private Ermittlung.</p><button className="btn primary" onClick={onAdd}><Icon name="Plus" /> Neuer Fall</button></div>
          : <div className="list">{priority.map(c => <CaseCard key={c.id} c={c} onOpen={onOpen} />)}</div>}
      </section>

      {restOfficial.length > 0 && (
        <section>
          <div className="sec-head"><h2>Weitere offizielle Fälle</h2><span className="muted">{restOfficial.length}</span></div>
          <div className="list">{restOfficial.map(c => <CaseCard key={c.id} c={c} onOpen={onOpen} compact />)}</div>
        </section>
      )}

      {(restPrivate.length > 0 || data.longPrivate.length > 0) && (
        <section className="after-hours">
          <div className="sec-head"><h2><Icon name="Moon" size={18} /> Nach Dienstschluss</h2><span className="muted">private Ermittlungen</span></div>
          <div className="list">
            {restPrivate.map(c => <CaseCard key={c.id} c={c} onOpen={onOpen} compact />)}
            {data.longPrivate.map(c => <CaseCard key={c.id} c={c} onOpen={onOpen} compact />)}
          </div>
        </section>
      )}
    </div>
  );
}
