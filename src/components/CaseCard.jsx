import { Icon, AreaTag } from './ui.jsx';
import { fmtDate, today } from '../logic/dates.js';
import { recLabel } from '../logic/recurrence.js';
import { isCold, isOverdue, caseXP } from '../logic/game.js';
import { TYPES, AREAS } from '../logic/world.js';
import { useComplete } from '../hooks.js';

export default function CaseCard({ c, onOpen, compact }) {
  const complete = useComplete();
  const t = today();
  const cold = isCold(c, t), over = isOverdue(c, t);
  const steps = c.steps || [];
  const doneSteps = steps.filter(s => s.done).length;
  const done = c.status === 'done';
  return (
    <article className={'case' + (done ? ' done' : '') + (cold ? ' cold' : over ? ' over' : '') + (compact ? ' compact' : '')} style={{ '--c': AREAS[c.area]?.color }}>
      <button className="case-check" onClick={() => complete(c)} disabled={done} aria-label={done ? 'Erledigt' : `Fall „${c.title}“ abschließen`}>
        <Icon name={done ? 'CheckCheck' : 'Check'} size={20} />
      </button>
      <button className="case-main" onClick={() => onOpen(c)}>
        <div className="case-meta">
          <span className="case-no">{c.no}</span>
          {cold && <span className="flag cold">Cold Case · ×2</span>}
          {!cold && over && <span className="flag over">überfällig</span>}
        </div>
        <div className="case-title">{c.title || 'Ohne Titel'}</div>
        <div className="case-info">
          <AreaTag area={c.area} small />
          {c.type !== 'fall' && <span className="muted">{TYPES[c.type]?.label}</span>}
          {c.due && <span className={over ? 'warn' : 'muted'}><Icon name="Calendar" size={12} /> {fmtDate(c.due, t)}</span>}
          {c.rec && <span className="muted"><Icon name="Repeat" size={12} /> {recLabel(c.rec)}</span>}
          {steps.length > 0 && <span className="muted"><Icon name="Waypoints" size={12} /> {doneSteps}/{steps.length} Spuren</span>}
          {!done && <span className="xp">+{caseXP(c, t)} XP</span>}
        </div>
      </button>
    </article>
  );
}
