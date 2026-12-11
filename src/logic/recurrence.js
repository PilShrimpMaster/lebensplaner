import { addDays, addMonths, dow, weekStart, diffDays } from './dates.js';

// rec: null | {kind:'daily'} | {kind:'weekly', days:[0..6]} | {kind:'interval', every:n}
//      | {kind:'monthly'} | {kind:'perWeek', times:n}

export const recLabel = rec => {
  if (!rec) return '';
  const WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  switch (rec.kind) {
    case 'daily': return 'täglich';
    case 'weekly': return (rec.days || []).length === 7 ? 'täglich' : 'jeden ' + (rec.days || []).map(d => WD[d]).join(', ');
    case 'interval': return `alle ${rec.every} Tage`;
    case 'monthly': return 'monatlich';
    case 'perWeek': return `${rec.times}× pro Woche`;
    default: return '';
  }
};

/**
 * Nächstes Fälligkeitsdatum nach einem Abschluss.
 * @param rec Wiederholung
 * @param due bisheriges Fälligkeitsdatum (oder null)
 * @param doneOn Tag des Abschlusses
 * @param doneThisWeek Anzahl Abschlüsse dieses Falls in der Woche von doneOn, inklusive des aktuellen
 */
export function nextDue(rec, due, doneOn, doneThisWeek = 1) {
  if (!rec) return null;
  const base = due && diffDays(due, doneOn) > 0 ? due : doneOn;
  switch (rec.kind) {
    case 'daily': return addDays(base, 1);
    case 'weekly': {
      const days = rec.days && rec.days.length ? rec.days : [dow(base)];
      for (let i = 1; i <= 7; i++) { const c = addDays(base, i); if (days.includes(dow(c))) return c; }
      return addDays(base, 7);
    }
    case 'interval': return addDays(base, Math.max(1, rec.every | 0));
    case 'monthly': {
      const start = due || doneOn;
      let n = 1, c = addMonths(start, 1);
      while (diffDays(c, doneOn) <= 0 && n < 600) c = addMonths(start, ++n);
      return c;
    }
    case 'perWeek': {
      if (doneThisWeek >= (rec.times || 1)) return addDays(weekStart(doneOn), 7);
      return addDays(doneOn, 1);
    }
    default: return null;
  }
}
