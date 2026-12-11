// Wachsende Stadt: Was wird ab welchem Level oder Ortsrang sichtbar?
import { AREAS } from './world.js';

export const UNLOCKS = [
  { id: 'lamps', title: 'Straßenlaternen', desc: 'Die Hauptstraßen leuchten nachts.', need: { level: 2 } },
  { id: 'scooter', title: 'Dienstroller', desc: 'Fahrmodus: mit dem Roller über die Straßen.', need: { level: 2 } },
  { id: 'umbrellas', title: 'Strandschirme', desc: 'Bunte Schirme und Liegen in Miami Beach.', need: { area: 'sport', level: 2 } },
  { id: 'marina', title: 'Volle Marina', desc: 'Mehr Boote in Coconut Grove.', need: { area: 'privat', level: 2 } },
  { id: 'track', title: 'Laufbahn auf Key Biscayne', desc: 'Eine Laufstrecke zwischen den Palmen.', need: { area: 'gesundheit', level: 2 } },
  { id: 'heli', title: 'Hubschrauber der Wache', desc: 'Landeplatz und Hubschrauber auf dem Dach.', need: { area: 'arbeit', level: 3 } },
  { id: 'campus', title: 'Campusturm', desc: 'Die Baustelle in Coral Gables wird zum Uni-Turm.', need: { area: 'schule', level: 3 } },
  { id: 'boat', title: 'Eigenes Boot', desc: 'Fahrmodus auf dem Wasser, ab der Marina.', need: { level: 4 } },
  { id: 'pier', title: 'Leuchtender Pier', desc: 'Ein Pier mit Lichterkette in Miami Beach.', need: { area: 'sport', level: 4 } },
  { id: 'skyline', title: 'Neuer Wolkenkratzer', desc: 'Die Baustelle in Downtown wird zum höchsten Turm.', need: { level: 7 } },
  { id: 'blimp', title: 'Luftschiff', desc: 'Kreist mit Neonlicht über der Stadt.', need: { level: 10 } },
];

export function isUnlocked(u, sum) {
  if (u.need.area) return (sum.areaLevels[u.need.area]?.level || 0) >= u.need.level;
  return sum.level.level >= u.need.level;
}
export const unlockedSet = sum => new Set(UNLOCKS.filter(u => isUnlocked(u, sum)).map(u => u.id));
export const needLabel = u => (u.need.area ? `${AREAS[u.need.area].label} Rang ${u.need.level}` : `Level ${u.need.level}`);
