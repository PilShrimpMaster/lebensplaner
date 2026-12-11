import { useEffect, useState } from 'react';
import { Sheet, Icon } from './ui.jsx';
import { AREAS, AREA_KEYS, TYPES, EFFORT, FILES } from '../logic/world.js';
import { WD, today, dow } from '../logic/dates.js';
import { caseXP } from '../logic/game.js';
import { db, createCase, updateCase, deleteCase, toggleStep, reopenCase, uid, blankCase } from '../db.js';
import { useComplete, usePromotion, snapshot } from '../hooks.js';
import { playTick } from '../logic/sound.js';
import { useFx } from './ui.jsx';

const REC_KINDS = [
  ['none', 'Keine'], ['daily', 'Täglich'], ['weekly', 'Bestimmte Wochentage'],
  ['perWeek', 'X-mal pro Woche'], ['interval', 'Alle X Tage'], ['monthly', 'Monatlich'],
];

export default function CaseSheet({ value, onClose }) {
  const [c, setC] = useState(null);
  const [stepText, setStepText] = useState('');
  const complete = useComplete();
  const { toast } = useFx();
  const promote = usePromotion();
  const isNew = value && !value.id;

  useEffect(() => { setC(value ? { ...blankCase(), ...value, steps: [...(value.steps || [])] } : null); setStepText(''); }, [value]);
  if (!c) return null;

  const set = patch => setC(x => ({ ...x, ...patch }));
  const setArea = area => set({ area, file: AREAS[area].file });
  const rec = c.rec || { kind: 'none' };
  const setRec = r => set({ rec: r.kind === 'none' ? null : r, due: r.kind !== 'none' && !c.due ? today() : c.due });

  const persist = async () => {
    const data = { title: c.title.trim() || 'Ohne Titel', area: c.area, file: c.file, type: c.type, effort: Number(c.effort), due: c.due || null, rec: c.rec, steps: c.steps, notes: c.notes };
    if (isNew) await createCase(data); else await updateCase(c.id, data);
  };
  const save = async () => { await persist(); toast(isNew ? 'Neue Akte angelegt' : 'Akte gespeichert'); onClose(); };
  const finish = async () => { await persist(); onClose(); complete({ ...c }); };
  const remove = async () => {
    const backup = { ...value };
    await deleteCase(c.id); onClose();
    toast('Akte vernichtet', { action: 'Rückgängig', onAction: () => db.cases.put(backup) });
  };

  const addStep = () => { const t = stepText.trim(); if (!t) return; set({ steps: [...c.steps, { id: uid(), title: t, done: false }] }); setStepText(''); };
  const flipStep = async s => {
    if (isNew) { set({ steps: c.steps.map(x => x.id === s.id ? { ...x, done: !x.done } : x) }); return; }
    const before = await snapshot();
    const r = await toggleStep(c.id, s.id);
    set({ steps: c.steps.map(x => x.id === s.id ? { ...x, done: !x.done } : x) });
    if (r) { playTick(); promote(before); }
    if (r) toast(`Spur gesichert: +${r.xp} XP${r.bonus ? ' und Balance-Bonus' : ''}`);
  };

  return (
    <Sheet open onClose={onClose} title={isNew ? 'Neue Akte' : `Akte ${c.no || ''}`}
      footer={<>
        {!isNew && c.status === 'open' && <button className="btn primary" onClick={finish}><Icon name="Stamp" /> Abschließen · +{caseXP(c)} XP</button>}
        {!isNew && c.status === 'done' && <button className="btn" onClick={async () => { await reopenCase(c.id); onClose(); }}><Icon name="RotateCcw" /> Wieder öffnen</button>}
        <button className={'btn' + (isNew ? ' primary' : '')} onClick={save}><Icon name="Save" /> <span className={isNew ? '' : 'hide-sm'}>Speichern</span></button>
        {!isNew && <button className="btn ghost danger" onClick={remove} aria-label="Akte löschen"><Icon name="Trash2" /></button>}
      </>}>
      <label className="field">
        <span>Titel</span>
        <input className="typewriter" value={c.title} autoFocus={isNew} onChange={e => set({ title: e.target.value })} placeholder="Was ist zu tun?" onKeyDown={e => { if (e.key === 'Enter') save(); }} />
      </label>

      <div className="field"><span>Lebensbereich</span>
        <div className="chips">
          {AREA_KEYS.map(k => <button key={k} className={'chip' + (c.area === k ? ' on' : '')} style={{ '--c': AREAS[k].color }} onClick={() => setArea(k)}><Icon name={AREAS[k].icon} size={14} />{AREAS[k].label}</button>)}
        </div>
      </div>

      <div className="field"><span>Akte</span>
        <div className="seg">
          {Object.entries(FILES).map(([k, f]) => <button key={k} className={c.file === k ? 'on' : ''} onClick={() => set({ file: k })}>{f.label}</button>)}
        </div>
        <small className="muted">{c.file === 'offiziell' ? 'Pflichtaufgaben. Überfällige Fälle erhöhen den Verdachtsdruck.' : 'Persönliche Ziele. Liegen sie zu lange, steigt die innere Unruhe.'}</small>
      </div>

      <div className="grid2">
        <label className="field"><span>Missionstyp</span>
          <select value={c.type} onChange={e => set({ type: e.target.value })}>
            {Object.entries(TYPES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}
          </select>
          <small className="muted">{TYPES[c.type]?.hint}</small>
        </label>
        <label className="field"><span>Aufwand</span>
          <select value={c.effort} onChange={e => set({ effort: Number(e.target.value) })}>
            {Object.entries(EFFORT).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
          </select>
        </label>
      </div>

      <div className="grid2">
        <label className="field"><span>Fällig</span>
          <input type="date" value={c.due || ''} onChange={e => set({ due: e.target.value || null })} />
        </label>
        <label className="field"><span>Wiederholung</span>
          <select value={rec.kind} onChange={e => {
            const k = e.target.value;
            setRec(k === 'weekly' ? { kind: k, days: [dow(today())] } : k === 'perWeek' ? { kind: k, times: 3 } : k === 'interval' ? { kind: k, every: 2 } : { kind: k });
          }}>
            {REC_KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
      </div>
      {rec.kind === 'weekly' && (
        <div className="chips days">
          {WD.map((d, i) => { const on = (rec.days || []).includes(i); return <button key={d} className={'chip' + (on ? ' on' : '')} onClick={() => setRec({ ...rec, days: on ? rec.days.filter(x => x !== i) : [...(rec.days || []), i].sort() })}>{d}</button>; })}
        </div>
      )}
      {rec.kind === 'perWeek' && <label className="field inline"><span>Wie oft pro Woche?</span><input type="number" min="1" max="7" value={rec.times} onChange={e => setRec({ ...rec, times: Math.max(1, Math.min(7, Number(e.target.value) || 1)) })} /></label>}
      {rec.kind === 'interval' && <label className="field inline"><span>Alle wie viele Tage?</span><input type="number" min="1" max="365" value={rec.every} onChange={e => setRec({ ...rec, every: Math.max(1, Number(e.target.value) || 1) })} /></label>}

      <div className="field"><span>Spuren (Teilschritte)</span>
        <ul className="steps">
          {c.steps.map(s => (
            <li key={s.id} className={s.done ? 'done' : ''}>
              <button className="step-check" onClick={() => flipStep(s)} aria-label={s.done ? 'Spur wieder öffnen' : 'Spur abhaken'}><Icon name={s.done ? 'CheckSquare' : 'Square'} /></button>
              <span>{s.title}</span>
              <button className="icon-btn" onClick={() => set({ steps: c.steps.filter(x => x.id !== s.id) })} aria-label="Spur entfernen"><Icon name="X" size={14} /></button>
            </li>
          ))}
        </ul>
        <div className="row">
          <input value={stepText} onChange={e => setStepText(e.target.value)} placeholder="Neue Spur hinzufügen" onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addStep(); } }} />
          <button className="btn" onClick={addStep} aria-label="Spur hinzufügen"><Icon name="Plus" /></button>
        </div>
      </div>

      <label className="field"><span>Notizen</span>
        <textarea rows={3} value={c.notes} onChange={e => set({ notes: e.target.value })} placeholder="Hinweise, Links, Gedanken" />
      </label>
    </Sheet>
  );
}
