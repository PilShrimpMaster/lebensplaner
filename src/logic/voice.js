// Die innere Stimme: eigene, kurze Noir-Sätze. Kein Text aus irgendeiner Serie.

const LINES = {
  morning: [
    'Miami, früher Morgen. Die Sonne meint es schon wieder zu gut mit allen. Zeit fürs Briefing.',
    'Kaffee, Akten, ein neuer Tag. Die Stadt schläft nie, aber sie wartet auf niemanden.',
    'Der Funk knistert. Irgendwo da draußen liegt ein Fall, der nur auf mich wartet.',
    'Neuer Tag, neue Spuren. Fangen wir mit dem Unangenehmsten an, dann gehört der Rest uns.',
    'Die Bay glitzert, als hätte sie nichts zu verbergen. Ich weiß es besser.',
    'Im Briefing-Raum riecht es nach Kaffee und Donuts. Und nach Arbeit.',
    'Jeder Tag ist eine Akte. Heute schreibe ich sie selbst.',
  ],
  afternoon: [
    'Mittagshitze über Downtown. Die Klimaanlage gibt auf, ich nicht.',
    'Halbzeit. Die Spuren werden nicht kälter, wenn ich sie liegen lasse. Nur ich.',
    'Ein Fall nach dem anderen. So arbeitet ein Analyst. So arbeite ich.',
    'Draußen flimmert die Luft. Drinnen flimmert die Liste. Weiter.',
  ],
  evening: [
    'Dienstschluss. Jetzt beginnt der Teil des Tages, von dem im Revier niemand weiß.',
    'Die Sonne versinkt hinter den Everglades. Zeit für meine eigenen Ermittlungen.',
    'Neon geht an, die Stadt zieht sich um. Und ich auch.',
    'Abends wird Miami ehrlicher. Ich auch. Was habe ich heute wirklich geschafft?',
  ],
  night: [
    'Nacht über der Bay. Nur der Funk und ich sind noch wach.',
    'Um diese Zeit sind nur noch Ermittler und Möwen unterwegs. Und die Möwen schlafen.',
    'Ein guter Analyst weiß, wann er die Akte schließt. Morgen ist auch noch ein Tag.',
  ],
  done: [
    'Fall abgeschlossen. Stempel drauf. Ein gutes Gefühl.',
    'Akte zu. Die Stadt ist ein kleines bisschen ordentlicher.',
    'Spur gesichert. So einfach ist das, wenn man es einfach macht.',
    'Erledigt. LaGuerta wird nicken. Das ist bei ihr so etwas wie Applaus.',
    'Masuka wird behaupten, er hätte das schneller geschafft. Hat er nicht.',
    'Noch einer. Ich könnte mich daran gewöhnen.',
    'Sauber gearbeitet. Keine losen Enden.',
    'Und wieder ist ein Fall aus der Welt. Ich liebe dieses Geräusch, wenn der Stempel fällt.',
  ],
  cold: [
    'Ein Cold Case. Staubig, vergessen, endlich gelöst. Die besten Fälle sind die, die alle aufgegeben haben.',
    'Den hatte ich fast vergessen. Fast.',
  ],
  empty: [
    'Das Whiteboard ist leer. Entweder ein ruhiger Tag oder ich habe vergessen, Fälle aufzuschreiben.',
    'Keine offenen Fälle für heute. Verdächtig ruhig. Vielleicht Zeit für eine private Ermittlung?',
  ],
  allDone: [
    'Alles erledigt. Die Stadt gehört heute mir.',
    'Whiteboard sauber. Selbst LaGuerta hätte nichts auszusetzen.',
    'Alles erledigt. Debra wird fragen, wie ich das gemacht habe.',
  ],
  suspicion: [
    'Die Kollegen schauen schon. Ein paar offizielle Fälle sind überfällig. Zeit, die Fassade zu pflegen.',
    'Auf meinem Schreibtisch liegt eine Notiz: „Wir müssen reden.“ Besser, ich arbeite die alten Akten ab.',
    'Doakes beobachtet mich schon wieder. Ein paar überfällige Akten, und er findet einen Grund.',
  ],
  unrest: [
    'Ich spüre es wieder. Meine eigenen Ermittlungen liegen zu lange. Das lässt mich nicht los.',
    'Die Hütte in den Everglades verstaubt. Meine privaten Ziele warten nicht ewig.',
  ],
  streak: [
    'Tag für Tag im Dienst. Eine Serie, auf die man stolz sein kann.',
    'Die Serie hält. Gewohnheit ist das beste Alibi.',
  ],
};

const hash = s => { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

export const timeOfDay = (d = new Date()) => {
  const h = d.getHours();
  if (h < 5) return 'night';
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  if (h < 22) return 'evening';
  return 'night';
};

/** Satz für einen Kontext; mit seed stabil (z. B. pro Tag), sonst zufällig */
export function line(kind, seed) {
  const list = LINES[kind] || LINES.morning;
  const i = seed != null ? hash(String(seed) + kind) % list.length : Math.floor(Math.random() * list.length);
  return list[i];
}

/** Der Satz für das Briefing */
export function briefingLine({ t, due, done, suspicion, unrest, streak }) {
  if (suspicion >= 50) return line('suspicion', t);
  if (unrest >= 60) return line('unrest', t);
  if (due === 0 && done > 0) return line('allDone', t);
  if (due === 0) return line('empty', t);
  if (streak >= 5 && hash(t) % 3 === 0) return line('streak', t);
  return line(timeOfDay(), t);
}
