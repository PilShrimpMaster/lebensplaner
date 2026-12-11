import { useMemo, useState } from 'react';
import CaseCard from '../components/CaseCard.jsx';
import { Icon } from '../components/ui.jsx';
import { AREAS, AREA_KEYS } from '../logic/world.js';
import { briefingOrder } from '../logic/game.js';

const TABS = [['offiziell', 'Offiziell'], ['privat', 'Privat'], ['alle', 'Alle offen'], ['erledigt', 'Archiv']];

export default function Akten({ cases, onOpen, onAdd, filter, setFilter }) {
  const [q, setQ] = useState('');
  const { tab, area } = filter;
  const list = useMemo(() => {
    let l = cases;
    if (tab === 'erledigt') l = l.filter(c => c.status === 'done').sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
    else {
      l = l.filter(c => c.status === 'open');
      if (tab !== 'alle') l = l.filter(c => c.file === tab);
      l = [...l].sort((a, b) => briefingOrder(a, b));
    }
    if (area) l = l.filter(c => c.area === area);
    if (q.trim()) { const s = q.trim().toLowerCase(); l = l.filter(c => (c.title + ' ' + (c.notes || '') + ' ' + c.no).toLowerCase().includes(s)); }
    return l;
  }, [cases, tab, area, q]);

  return (
    <div className="view">
      <div className="page-head">
        <div><div className="kicker">Aktenschrank</div><h1>{tab === 'privat' ? 'Private Ermittlungen' : tab === 'erledigt' ? 'Archiv' : tab === 'offiziell' ? 'Offizielle Fälle' : 'Alle offenen Fälle'}</h1></div>
        <button className="btn primary" onClick={onAdd}><Icon name="Plus" /> Neu</button>
      </div>
      <div className="seg wide" role="tablist">
        {TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setFilter({ ...filter, tab: k })}>{l}</button>)}
      </div>
      <div className="chips scroll">
        <button className={'chip' + (!area ? ' on' : '')} onClick={() => setFilter({ ...filter, area: null })}>Alle Bereiche</button>
        {AREA_KEYS.map(k => <button key={k} className={'chip' + (area === k ? ' on' : '')} style={{ '--c': AREAS[k].color }} onClick={() => setFilter({ ...filter, area: area === k ? null : k })}><Icon name={AREAS[k].icon} size={14} />{AREAS[k].label}</button>)}
      </div>
      <label className="search"><Icon name="Search" size={16} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Akten durchsuchen" aria-label="Akten durchsuchen" /></label>
      {list.length === 0
        ? <div className="empty"><p>{tab === 'erledigt' ? 'Noch nichts im Archiv.' : 'Keine offenen Akten hier.'}</p></div>
        : <div className="list">{list.map(c => <CaseCard key={c.id} c={c} onOpen={onOpen} />)}</div>}
    </div>
  );
}
