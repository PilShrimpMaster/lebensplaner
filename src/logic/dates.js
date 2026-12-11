// Datumshilfen. Alle Tage als lokale Strings 'YYYY-MM-DD'.

const pad = n => String(n).padStart(2, '0');

export const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const today = (now = new Date()) => ymd(now);
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
export const diffDays = (a, b) => Math.round((parse(a) - parse(b)) / 864e5); // a - b
/** Wochentag 0 = Montag … 6 = Sonntag */
export const dow = s => (parse(s).getDay() + 6) % 7;
export const weekStart = s => addDays(s, -dow(s));
export const addMonths = (s, n) => {
  const d = parse(s); const day = d.getDate();
  d.setDate(1); d.setMonth(d.getMonth() + n);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return ymd(d);
};
export const isoWeek = s => {
  const d = parse(s); const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const n = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - n);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t - y0) / 864e5 + 1) / 7);
};

export const WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
export const WD_LONG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const MON = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'];

export const fmtDate = (s, ref = today()) => {
  if (!s) return '';
  const k = diffDays(s, ref);
  if (k === 0) return 'heute';
  if (k === 1) return 'morgen';
  if (k === -1) return 'gestern';
  if (k > 1 && k < 7) return WD_LONG[dow(s)];
  const d = parse(s);
  return `${d.getDate()}. ${MON[d.getMonth()]}${d.getFullYear() !== parse(ref).getFullYear() ? ' ' + d.getFullYear() : ''}`;
};

export const fmtLong = s => { const d = parse(s); return `${WD_LONG[dow(s)]}, ${d.getDate()}. ${MON[d.getMonth()]} ${d.getFullYear()}`; };
