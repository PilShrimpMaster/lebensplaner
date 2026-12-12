// Schnelleingabe: "Mathe-Hausaufgabe morgen #schule" -> Fall-Vorschlag
import { today, addDays, dow, parse as parseDay, ymd } from './dates.js';
import { AREAS } from './world.js';

const KEYWORDS = {
  schule: ['schule', 'hausaufgabe', 'hausaufgaben', 'mathe', 'deutsch', 'englisch', 'französisch', 'latein', 'bio', 'biologie', 'chemie', 'physik', 'geschichte', 'erdkunde', 'lernen', 'prüfung', 'klausur', 'klassenarbeit', 'referat', 'vokabeln', 'test', 'uni', 'vorlesung', 'hausarbeit', 'lehrer'],
  arbeit: ['arbeit', 'job', 'meeting', 'kunde', 'kunden', 'chef', 'chefin', 'büro', 'schicht', 'projekt', 'bericht', 'präsentation', 'mail', 'e-mail', 'bewerbung', 'kollege', 'kollegin'],
  sport: ['sport', 'training', 'trainieren', 'laufen', 'joggen', 'gym', 'fitness', 'schwimmen', 'fußball', 'radfahren', 'rad', 'workout', 'yoga', 'liegestütze', 'krafttraining', 'basketball', 'tennis'],
  gesundheit: ['arzt', 'ärztin', 'zahnarzt', 'schlaf', 'schlafen', 'trinken', 'wasser', 'medikament', 'medikamente', 'meditation', 'meditieren', 'gesundheit', 'physio', 'apotheke', 'vitamine'],
  freizeit: ['freizeit', 'hobby', 'spiel', 'zocken', 'gaming', 'konzert', 'party', 'strand', 'ausflug', 'urlaub', 'serie', 'film', 'festival', 'museum', 'grillen', 'angeln', 'boot', 'chillen', 'entspannen'],
  freundin: ['freundin', 'partnerin', 'date', 'jahrestag', 'kino', 'candlelight', 'romantisch'],
  privat: ['privat', 'mama', 'papa', 'oma', 'opa', 'freund', 'freunde', 'familie', 'aufräumen', 'putzen', 'einkaufen', 'wäsche', 'geburtstag', 'geschenk', 'anrufen', 'haushalt'],
};
const DAYS = { montag: 0, dienstag: 1, mittwoch: 2, donnerstag: 3, freitag: 4, samstag: 5, sonntag: 6 };
const DAYS_SHORT = { mo: 0, di: 1, mi: 2, do: 3, fr: 4, sa: 5, so: 6 };

export function parseQuick(input, t = today()) {
  let s = ' ' + input.trim() + ' ';
  const out = { title: '', area: null, due: null, rec: null, effort: 1 };
  const take = re => { const m = s.match(re); if (m) s = s.replace(m[0], ' '); return m; };

  // Hashtag-Bereich
  let m = take(/\s#(schule|arbeit|privat|privatleben|sport|gesundheit|freundin|freizeit)\b/i);
  if (m) out.area = m[1].toLowerCase().startsWith('privat') ? 'privat' : m[1].toLowerCase();

  // Wichtigkeit
  m = take(/\s(!{1,3})(?=\s)/);
  if (m) out.effort = Math.min(3, 1 + m[1].length);

  // Wiederholungen
  if ((m = take(/\s(\d)\s*[x×]\s*(?:pro|die|\/)\s*woche\b/i))) out.rec = { kind: 'perWeek', times: Number(m[1]) };
  else if (take(/\s(täglich|jeden tag)\b/i)) out.rec = { kind: 'daily' };
  else if ((m = take(/\s(?:jeden|jede|immer)\s+(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)\b/i))) out.rec = { kind: 'weekly', days: [DAYS[m[1].toLowerCase()]] };
  else if ((m = take(/\salle\s+(\d+)\s+tage\b/i))) out.rec = { kind: 'interval', every: Number(m[1]) };
  else if (take(/\swöchentlich\b/i)) out.rec = { kind: 'weekly', days: [dow(t)] };
  else if (take(/\smonatlich\b/i)) out.rec = { kind: 'monthly' };

  // Datum
  if (take(/\sübermorgen\b/i)) out.due = addDays(t, 2);
  else if (take(/\smorgen\b/i)) out.due = addDays(t, 1);
  else if (take(/\sheute\b/i)) out.due = t;
  else if ((m = take(/\sin\s+(\d+)\s+tagen?\b/i))) out.due = addDays(t, Number(m[1]));
  else if ((m = take(/\s(?:am\s+|bis\s+)?(\d{1,2})\.(\d{1,2})\.?(\d{2,4})?(?=\s)/))) {
    const y0 = parseDay(t).getFullYear();
    let y = m[3] ? Number(m[3].length === 2 ? '20' + m[3] : m[3]) : y0;
    let d = new Date(y, Number(m[2]) - 1, Number(m[1]), 12);
    if (!m[3] && ymd(d) < t) d = new Date(y + 1, Number(m[2]) - 1, Number(m[1]), 12);
    if (!isNaN(d)) out.due = ymd(d);
  } else if ((m = take(/\s(?:am\s+|bis\s+)?(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|mo|di|mi|do|fr|sa|so)\b(?!\S)/i))) {
    const w = m[1].toLowerCase(); const target = DAYS[w] ?? DAYS_SHORT[w];
    let k = (target - dow(t) + 7) % 7; if (k === 0) k = 7;
    out.due = addDays(t, k);
  }
  if (out.rec && !out.due) out.due = t;

  out.title = s.replace(/\s+/g, ' ').trim();
  if (out.title) out.title = out.title[0].toUpperCase() + out.title.slice(1);

  if (!out.area) {
    const words = out.title.toLowerCase().split(/[^a-zäöüß-]+/).flatMap(w => [w, ...w.split('-')]);
    for (const [area, list] of Object.entries(KEYWORDS)) if (words.some(w => list.includes(w))) { out.area = area; break; }
  }
  if (!out.area) out.area = 'privat';
  out.file = AREAS[out.area].file;
  out.type = out.rec && out.effort === 1 ? 'routine' : 'fall';
  return out;
}
