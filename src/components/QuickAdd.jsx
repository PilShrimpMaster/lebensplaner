import { useState, useMemo } from 'react';
import { Sheet, Icon, AreaTag, useFx } from './ui.jsx';
import { parseQuick } from '../logic/parse.js';
import { fmtDate } from '../logic/dates.js';
import { recLabel } from '../logic/recurrence.js';
import { createCase } from '../db.js';
import { FILES } from '../logic/world.js';

export default function QuickAdd({ open, onClose, onDetails }) {
  const [text, setText] = useState('');
  const { toast } = useFx();
  const p = useMemo(() => (text.trim() ? parseQuick(text) : null), [text]);

  const add = async () => {
    if (!p || !p.title) return;
    const c = await createCase(p);
    toast(`Akte ${c.no} angelegt`);
    setText(''); onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title="Neuer Fall"
      footer={<>
        <button className="btn primary" disabled={!p || !p.title} onClick={add}><Icon name="Plus" /> Anlegen</button>
        <button className="btn" onClick={() => { onDetails(p || {}); setText(''); }}><Icon name="FileText" /> Mit Details</button>
      </>}>
      <label className="field">
        <span>Was ist zu tun?</span>
        <input className="typewriter big" autoFocus value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') add(); }}
          placeholder="z. B. Mathe-Hausaufgabe morgen" />
      </label>
      <p className="muted small">Erkennt Bereich, Datum und Wiederholung: <i>morgen</i>, <i>Freitag</i>, <i>15.12.</i>, <i>täglich</i>, <i>3x pro Woche</i>, <i>#sport</i>, <i>!</i> für wichtig.</p>
      {p && p.title && (
        <div className="preview">
          <div className="case-title typewriter">{p.title}</div>
          <div className="case-info">
            <AreaTag area={p.area} small />
            <span className="muted">{FILES[p.file].short}</span>
            {p.due && <span className="muted"><Icon name="Calendar" size={12} /> {fmtDate(p.due)}</span>}
            {p.rec && <span className="muted"><Icon name="Repeat" size={12} /> {recLabel(p.rec)}</span>}
            {p.effort > 1 && <span className="muted">wichtig</span>}
          </div>
        </div>
      )}
    </Sheet>
  );
}
