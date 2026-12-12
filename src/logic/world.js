// Feste Spielwelt-Daten: Lebensbereiche, Orte, Missionstypen, Ränge.
// Alle Namen sind frei erfunden (Behörde, Kollegen); Orte sind echte Miami-Stadtteile.

export const AGENCY = { short: 'CCPD', long: 'Coral Coast Police Department' };

export const AREAS = {
  schule:     { label: 'Schule',      place: 'Coral Gables',       color: '#b18cff', file: 'offiziell', icon: 'GraduationCap' },
  arbeit:     { label: 'Arbeit',      place: 'Downtown · Police Station', color: '#35e0ff', file: 'offiziell', icon: 'Briefcase' },
  privat:     { label: 'Privatleben', place: 'Coconut Grove & Little Havana', color: '#ffb547', file: 'privat', icon: 'Home' },
  sport:      { label: 'Sport',       place: 'Miami Beach',        color: '#ff4f8b', file: 'privat', icon: 'Dumbbell' },
  gesundheit: { label: 'Gesundheit',  place: 'Key Biscayne',       color: '#4fe3a1', file: 'privat', icon: 'HeartPulse' },
  freundin:   { label: 'Freundin',    place: 'Haus deiner Freundin', color: '#ff8fab', file: 'privat', icon: 'Heart' },
};
export const AREA_KEYS = Object.keys(AREAS);

export const FILES = {
  offiziell: { label: 'Offizielle Fälle', short: 'Offiziell' },
  privat:    { label: 'Private Ermittlungen', short: 'Privat' },
};

export const TYPES = {
  routine: { label: 'Routine-Einsatz', hint: 'Kleine Gewohnheit, schnell erledigt' },
  fall:    { label: 'Fall', hint: 'Normale Aufgabe' },
  gross:   { label: 'Großer Fall', hint: 'Projekt mit Teilschritten (Spuren)' },
  ziel:    { label: 'Langzeit-Ermittlung', hint: 'Persönliches Ziel mit Meilensteinen' },
  sonder:  { label: 'Sonderauftrag', hint: 'Selbst gesetzte Wochen-Challenge' },
};

export const EFFORT = { 1: 'Kurz', 2: 'Mittel', 3: 'Aufwendig' };

// Laufbahn: Mindest-Gesamtlevel je Rang
export const RANKS = [
  { min: 1,  title: 'Praktikant im Labor' },
  { min: 3,  title: 'Forensik-Techniker' },
  { min: 6,  title: 'Forensik-Analyst' },
  { min: 10, title: 'Leitender Analyst' },
  { min: 15, title: 'Laborleiter' },
  { min: 20, title: 'Chef der Spurensicherung' },
];

// Das Team der Miami Metro Police Station (vom Nutzer gewünscht, nur für den privaten Gebrauch)
export const STAFF = [
  { id: 'matthews', name: 'Thomas Matthews', role: 'Deputy Chief der Behörde' },
  { id: 'laguerta', name: 'Maria LaGuerta', role: 'Captain der Mordkommission' },
  { id: 'doakes', name: 'James Doakes', role: 'Sergeant der Mordkommission' },
  { id: 'debra', name: 'Debra Morgan', role: 'Detective der Mordkommission' },
  { id: 'batista', name: 'Angel Batista', role: 'Detective der Mordkommission' },
  { id: 'quinn', name: 'Joey Quinn', role: 'Detective der Mordkommission' },
  { id: 'masuka', name: 'Vince Masuka', role: 'Leiter der Forensik' },
];
const staff = id => STAFF.find(s => s.id === id);
/** Wessen Vertrauen gewinnst du in welchem Lebensbereich? */
export const COLLEAGUES = {
  arbeit:     staff('laguerta'),
  schule:     staff('masuka'),
  privat:     staff('debra'),
  sport:      staff('batista'),
  gesundheit: staff('quinn'),
  freundin:   staff('debra'),
};

// Orte auf der Stadtkarte (SVG-Koordinaten 0..400 x 0..300)
export const PLACES = [
  { id: 'hq',       name: 'Miami Metro Police Station', sub: 'Downtown',       area: 'arbeit',     x: 236, y: 70 },
  { id: 'gables',   name: 'Coral Gables',    sub: 'Akademie',       area: 'schule',     x: 118, y: 200 },
  { id: 'grove',    name: 'Deine Wohnung',   sub: 'Coconut Grove',  area: 'privat',     x: 246, y: 240 },
  { id: 'freundin', name: 'Haus deiner Freundin', sub: 'Coral Gables', area: 'freundin', x: 143, y: 217 },
  { id: 'havana',   name: 'Little Havana',   sub: 'Café & Familie', area: 'privat',     x: 148, y: 112 },
  { id: 'beach',    name: 'Miami Beach',     sub: 'Strand & Gym',   area: 'sport',      x: 346, y: 72 },
  { id: 'key',      name: 'Key Biscayne',    sub: 'Klinik',         area: 'gesundheit', x: 318, y: 250 },
  { id: 'glades',   name: 'Everglades',      sub: 'Geheime Hütte',  area: null,         x: 48,  y: 150 },
  { id: 'port',     name: 'Hafen',           sub: 'Sonderaufträge', area: null,         x: 287, y: 126 },
];
