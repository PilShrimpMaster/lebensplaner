// Detaillierte Cartoon-Figuren für das Team der Station (selbst gezeichnet als SVG, angelehnt an Frisur, Kleidung und Auftreten der Figuren).
import { useId } from 'react';

const LOOKS = {
  matthews: { bg: ['#35e0ff', '#1b6c8c'], skin: '#efc3a2', skinD: '#d39d7c', hair: '#d4d4d4', hairD: '#a3a3a3', style: 'receding', outfit: 'suit', cloth: '#1f2a44', clothD: '#141b2e', tie: '#b91c1c', mustache: '#c9c9c9', wrinkles: true, jowls: true, pin: true, eye: '#5b6b7a', brow: '#a3a3a3' },
  laguerta: { bg: ['#ff8fab', '#8c2f4f'], skin: '#d9a07a', skinD: '#b97f5c', hair: '#24140d', hairD: '#120905', style: 'long', outfit: 'blazer', cloth: '#1f1a24', clothD: '#120f15', inner: '#8b1e3f', hoops: true, lips: '#a3123f', lashes: true, necklace: true, eye: '#3b2314', brow: '#24140d' },
  doakes:   { bg: ['#ffb547', '#8c5a12'], skin: '#6e4332', skinD: '#4f2e22', hair: '#151515', hairD: '#000', style: 'shaved', outfit: 'leather', cloth: '#1a1a1a', clothD: '#0a0a0a', inner: '#3a3f47', goatee: '#141414', stern: true, chainBadge: true, eye: '#2a1810', brow: '#111' },
  debra:    { bg: ['#b18cff', '#4f3591'], skin: '#f2c8a8', skinD: '#d9a585', hair: '#3a2416', hairD: '#24160d', style: 'ponytail', outfit: 'jacket', cloth: '#5b5446', clothD: '#3f3a30', inner: '#9ca3af', lashes: true, beltBadge: true, smirk: true, freckles: true, eye: '#4a6b8a', brow: '#3a2416' },
  batista:  { bg: ['#4fe3a1', '#1f7a55'], skin: '#c48b62', skinD: '#a26c47', hair: '#1c1410', hairD: '#0b0806', style: 'slick', outfit: 'suit', cloth: '#8a7458', clothD: '#6b5843', tie: '#d9b36a', mustache: '#1c1410', soul: true, hat: '#3b342d', hatBand: '#1c1917', chain: true, eye: '#2e1d12', brow: '#1c1410' },
  quinn:    { bg: ['#ff4f8b', '#8c1f47'], skin: '#efc2a0', skinD: '#d29e7c', hair: '#6b4a2b', hairD: '#4a321c', style: 'messy', outfit: 'leather', cloth: '#5a3b26', clothD: '#3f281a', inner: '#9aa3ad', stubble: '#6b4a2b', eye: '#4f8a9a', brow: '#5a3d22' },
  masuka:   { bg: ['#7ed957', '#3a7a23'], skin: '#e3b98f', skinD: '#c49a70', hair: '#1f1f1f', hairD: '#000', style: 'bald', outfit: 'records', cloth: '#bfe6cf', clothD: '#93c9ab', glasses: 'rimless', lanyard: true, eye: '#2a1a10', brow: '#121212' },
};

export default function StaffAvatar({ id, size = 64 }) {
  const L = LOOKS[id]; const u = useId().replace(/:/g, '');
  if (!L) return null;
  const g = n => `url(#${n}${u})`;
  const hairBack = {
    long: <path d="M27 42 Q24 66 30 84 Q38 90 44 86 L56 86 Q62 90 70 84 Q76 66 73 42 Q70 20 50 19 Q30 20 27 42 Z" fill={g('hair')} />,
    ponytail: <><path d="M64 34 Q84 40 78 66 Q76 74 70 78 Q72 62 66 50 Z" fill={g('hair')} /><circle cx="66" cy="36" r="3" fill="#7c3aed" /></>,
  }[L.style];
  const hairTop = {
    receding: <><path d="M31 44 Q30 30 36 25 Q34 34 35 44 Z M69 44 Q70 30 64 25 Q66 34 65 44 Z" fill={g('hair')} /><path d="M38 24 Q50 20 62 24 Q56 22 50 22.5 Q44 22 38 24 Z" fill={L.hairD} opacity="0.6" /></>,
    long: <><path d="M30 46 Q29 21 50 20 Q71 21 70 46 Q66 31 56 27 Q46 33 32 47 Z" fill={g('hair')} /><path d="M56 27 Q63 32 66 42" stroke="#ffffff" strokeOpacity="0.18" strokeWidth="2" fill="none" /></>,
    ponytail: <><path d="M31 42 Q31 21 50 20.5 Q69 21 69 42 Q64 28 51 28 Q38 28 31 42 Z" fill={g('hair')} /><path d="M33 40 Q32 48 34 52 M67 40 Q68 48 66.5 52" stroke={L.hair} strokeWidth="1.6" fill="none" /><path d="M42 23 Q50 21 58 24" stroke="#ffffff" strokeOpacity="0.2" strokeWidth="2" fill="none" /></>,
    slick: <><path d="M31 41 Q31 22 50 21 Q69 22 69 41 Q66 28 52 27 Q38 27 31 41 Z" fill={g('hair')} /><path d="M38 26 Q50 23 62 27 M40 29 Q52 26 63 30" stroke="#ffffff" strokeOpacity="0.2" strokeWidth="1.2" fill="none" /></>,
    messy: <><path d="M30 41 Q28 26 36 21 L38 25 Q42 17 48 21 Q52 15 57 21 Q63 17 64 24 Q71 25 70 41 Q66 30 56 31 L52 27 L47 31 Q37 30 30 41 Z" fill={g('hair')} /><path d="M44 22 Q47 27 46 31 M56 22 Q55 27 58 31" stroke={L.hairD} strokeWidth="1.2" fill="none" /></>,
    spiky: <path d="M31 39 L32 27 L37 30 L39 21 L44 27 L48 18 L52 26 L57 19 L59 27 L64 22 L66 30 L69 28 L69 39 Q62 30 50 30 Q38 30 31 39 Z" fill={g('hair')} />,
    bald: <><path d="M31.5 46 Q31 38 33.5 34 Q33 41 34.5 47 Z M68.5 46 Q69 38 66.5 34 Q67 41 65.5 47 Z" fill={L.hair} opacity="0.85" /><path d="M39 28 Q46 23.5 55 24.5" stroke="#ffffff" strokeOpacity="0.4" strokeWidth="3" fill="none" strokeLinecap="round" /><ellipse cx="58" cy="27" rx="2" ry="1.2" fill="#ffffff" opacity="0.35" /></>,
    shaved: <><path d="M32 38 Q33 22 50 21 Q67 22 68 38 Q62 28 50 27.5 Q38 28 32 38 Z" fill={L.hair} opacity="0.35" /><path d="M38 27 Q46 23 54 24" stroke="#ffffff" strokeOpacity="0.28" strokeWidth="2.4" fill="none" strokeLinecap="round" /></>,
  }[L.style];
  const torso = 'M14 100 Q16 78 36 73 L44 71 L56 71 L64 73 Q84 78 86 100 Z';
  const body = {
    suit: <><path d={torso} fill={g('cloth')} /><path d="M43 71 L50 88 L57 71 Z" fill="#f8fafc" /><path d="M43 71 L47 82 L41 92 L36 74 Z M57 71 L53 82 L59 92 L64 74 Z" fill={L.clothD} /><path d="M48.6 74.5 L51.4 74.5 L53 91 L50 96 L47 91 Z" fill={L.tie} /><path d="M48.6 74.5 L51.4 74.5 L50.8 77 L49.2 77 Z" fill="#000" opacity="0.25" />{L.pin && <circle cx="62" cy="80" r="1.6" fill="#ef4444" stroke="#fff" strokeWidth="0.6" />}</>,
    blazer: <><path d={torso} fill={g('cloth')} /><path d="M42 71 L50 86 L58 71 Z" fill={L.inner} /><path d="M43 71 L50 82 L57 71 Q55 75 50 77 Q45 75 43 71 Z" fill={L.skin} /><path d="M42 71 L46 84 L39 94 L35 75 Z M58 71 L54 84 L61 94 L65 75 Z" fill={L.clothD} />{L.necklace && <path d="M44 72 Q50 79 56 72" stroke="#facc15" strokeWidth="1" fill="none" />}</>,
    leather: <><path d={torso} fill={g('cloth')} /><path d="M43 71 L50 80 L57 71 L59 100 L41 100 Z" fill={L.inner} /><path d="M42 71 L38 86 L43 100 M58 71 L62 86 L57 100" stroke={L.clothD} strokeWidth="2.5" fill="none" /><path d="M36 74 L33 84 M64 74 L67 84" stroke="#ffffff" strokeOpacity="0.15" strokeWidth="1.5" /><path d="M41 90 L41 100" stroke="#9ca3af" strokeWidth="0.8" strokeDasharray="1 1" /></>,
    jacket: <><path d={torso} fill={g('cloth')} /><path d="M42 72 Q50 80 58 72 L57 100 L43 100 Z" fill={L.inner} /><path d="M42 72 L39 100 M58 72 L61 100" stroke={L.clothD} strokeWidth="2" /><path d="M36 76 Q34 84 36 92" stroke="#ffffff" strokeOpacity="0.12" strokeWidth="2" fill="none" /></>,
    records: <><path d={torso} fill={g('cloth')} />
      {Array.from({ length: 18 }, (_, k) => <path key={'st' + k} d={`M${16 + k * 4} 76 L${16 + k * 4} 100`} stroke="#ffffff" strokeOpacity="0.35" strokeWidth="0.8" />)}
      {[[24, 86], [31, 95], [36, 80], [62, 79], [68, 92], [76, 86], [42, 96], [58, 97], [28, 79], [72, 98]].map(([x, y]) => <g key={x + '-' + y}><circle cx={x} cy={y} r="2.6" fill="#1f2937" /><circle cx={x} cy={y} r="1" fill={(x + y) % 3 ? '#dc2626' : '#2563eb'} /></g>)}
      <path d="M42 71 L50 79 L44 84 L37 74 Z M58 71 L50 79 L56 84 L63 74 Z" fill="#cfeedd" stroke={L.clothD} strokeWidth="0.6" />
      <rect x="55" y="84" width="11" height="9" fill="none" stroke={L.clothD} strokeWidth="0.7" /></>,
    labcoat: <><path d={torso} fill={g('cloth')} stroke="#cbd5e1" strokeWidth="0.6" /><path d="M43 71 L50 86 L57 71 Z" fill={L.inner} /><circle cx="47" cy="77" r="1.2" fill="#22d3ee" /><circle cx="52" cy="81" r="1.2" fill="#facc15" /><path d="M43 71 L48 84 L42 96 L37 74 Z M57 71 L52 84 L58 96 L63 74 Z" fill="#e2e8f0" /><path d="M50 86 L50 100" stroke="#cbd5e1" /><rect x="60" y="85" width="10" height="7" rx="1" fill="#e2e8f0" stroke="#cbd5e1" strokeWidth="0.5" /><path d="M62 85 L62 83 M65 85 L65 82" stroke="#2563eb" strokeWidth="1" /></>,
  }[L.outfit];
  const eyes = (
    <>
      {[41.5, 58.5].map(cx => (
        <g key={cx}>
          <ellipse cx={cx} cy="45" rx="4.3" ry={L.stern ? 2.6 : 3.2} fill="#fff" />
          <circle cx={cx + 0.4} cy="45.3" r="2.3" fill={L.eye} />
          <circle cx={cx + 0.4} cy="45.3" r="1.1" fill="#0b0b0b" />
          <circle cx={cx + 1.2} cy="44.4" r="0.7" fill="#fff" />
          <path d={`M${cx - 4.6} ${L.stern ? 43.8 : 43.4} Q${cx} ${L.stern ? 41.8 : 40.8} ${cx + 4.6} ${L.stern ? 43.8 : 43.4}`} stroke="#2b1a12" strokeWidth={L.lashes ? 1.5 : 1} fill="none" strokeLinecap="round" />
          {L.lashes && <path d={`M${cx + 3.6} 42.6 l1.6 -1.4 M${cx + 4.4} 43.6 l1.8 -0.8`} stroke="#2b1a12" strokeWidth="0.8" />}
          {L.wrinkles && <path d={`M${cx + (cx < 50 ? -5 : 5)} 46 l${cx < 50 ? -2 : 2} 1`} stroke={L.skinD} strokeWidth="0.7" />}
        </g>
      ))}
    </>
  );
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className="staff-avatar" aria-hidden="true">
      <defs>
        <radialGradient id={'bg' + u} cx="50%" cy="35%" r="70%"><stop offset="0" stopColor={L.bg[0]} /><stop offset="1" stopColor={L.bg[1]} /></radialGradient>
        <radialGradient id={'skin' + u} cx="42%" cy="38%" r="65%"><stop offset="0" stopColor={L.skin} /><stop offset="0.75" stopColor={L.skin} /><stop offset="1" stopColor={L.skinD} /></radialGradient>
        <linearGradient id={'hair' + u} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={L.hair} /><stop offset="1" stopColor={L.hairD} /></linearGradient>
        <linearGradient id={'cloth' + u} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={L.cloth} /><stop offset="1" stopColor={L.clothD} /></linearGradient>
        <clipPath id={'clip' + u}><circle cx="50" cy="50" r="50" /></clipPath>
      </defs>
      <g clipPath={g('clip')}>
        <rect width="100" height="100" fill={g('bg')} />
        <path d="M0 70 L100 58 L100 100 L0 100 Z" fill="#000" opacity="0.12" />
        {hairBack}
        {body}
        {L.lanyard && <><path d="M44 72 L46 92 M56 72 L52 92" stroke="#475569" strokeWidth="0.8" fill="none" /><rect x="44" y="91" width="10" height="9" rx="1.2" fill="#111827" /><rect x="45.5" y="92.5" width="7" height="4" fill="#e5e7eb" /><rect x="46" y="93" width="2.5" height="3" fill="#60a5fa" /></>}
        {L.chain && <path d="M44 73 Q50 80 56 73" stroke="#facc15" strokeWidth="1.2" fill="none" />}
        {L.chainBadge && <><path d="M44 72 L50 84 L56 72" stroke="#d1d5db" strokeWidth="0.8" fill="none" /><path d="M46.5 84 l3.5 -2.6 l3.5 2.6 l-0.9 4.4 l-2.6 1.8 l-2.6 -1.8 Z" fill="#facc15" stroke="#a16207" strokeWidth="0.7" /></>}
        {L.beltBadge && <path d="M63 90 l3.5 -2.6 l3.5 2.6 l-0.9 4.4 l-2.6 1.8 l-2.6 -1.8 Z" fill="#facc15" stroke="#a16207" strokeWidth="0.7" />}
        {/* Hals mit Schatten */}
        <path d="M43 60 L43 73 Q50 77 57 73 L57 60 Z" fill={L.skin} />
        <path d="M43 64 Q50 69 57 64 L57 67 Q50 72 43 67 Z" fill={L.skinD} opacity="0.7" />
        {/* Ohren */}
        {[30.5, 69.5].map(cx => <g key={cx}><ellipse cx={cx} cy="47" rx="4" ry="5.5" fill={L.skin} /><path d={`M${cx + (cx < 50 ? 1 : -1)} 44 q${cx < 50 ? -2 : 2} 3 0 6`} stroke={L.skinD} strokeWidth="0.9" fill="none" /></g>)}
        {/* Gesicht */}
        <path d={L.jowls ? 'M32 44 Q32 22 50 22 Q68 22 68 44 Q68 58 60 64 Q50 69 40 64 Q32 58 32 44 Z' : 'M32 43 Q32 22 50 22 Q68 22 68 43 Q67 57 59 63 Q50 68 41 63 Q33 57 32 43 Z'} fill={g('skin')} />
        {L.stubble && <path d="M34 50 Q36 62 44 65 Q50 67 56 65 Q64 62 66 50 Q64 58 56 60 Q50 61 44 60 Q36 58 34 50 Z" fill={L.stubble} opacity="0.32" />}
        {L.freckles && [[38, 51], [40, 53], [37, 54], [62, 51], [60, 53], [63, 54]].map(([x, y]) => <circle key={x + '' + y} cx={x} cy={y} r="0.5" fill={L.skinD} />)}
        {hairTop}
        {L.hat && <><ellipse cx="50" cy="27.5" rx="27" ry="5.5" fill={L.hat} /><path d="M35 28 Q35 13 50 12.5 Q65 13 65 28 Z" fill={L.hat} /><path d="M44 13.5 Q50 17 56 13.5" stroke="#000" strokeOpacity="0.3" strokeWidth="1.2" fill="none" /><rect x="35" y="22.5" width="30" height="4" fill={L.hatBand} /><ellipse cx="50" cy="28.5" rx="27" ry="3" fill="#000" opacity="0.15" /></>}
        {/* Augenbrauen */}
        {L.stern
          ? <path d="M36 39.5 L46.5 41.5 M64 39.5 L53.5 41.5" stroke={L.brow} strokeWidth="3" strokeLinecap="round" />
          : <path d="M36.5 39.5 Q41.5 36.8 46.5 39 M53.5 39 Q58.5 36.8 63.5 39.5" stroke={L.brow} strokeWidth="2.2" fill="none" strokeLinecap="round" />}
        {L.stern && <path d="M48.5 38 L48.5 41 M51.5 38 L51.5 41" stroke={L.skinD} strokeWidth="0.8" />}
        {eyes}
        {L.glasses === 'rimless' && <g stroke="#9ca3af" strokeWidth="0.9" fill="#e0f2fe" fillOpacity="0.18"><rect x="35" y="41" width="13" height="8.5" rx="2.5" /><rect x="52" y="41" width="13" height="8.5" rx="2.5" /><path d="M48 44 Q50 43 52 44 M35 43 L31 42 M65 43 L69 42" fill="none" stroke="#9ca3af" strokeWidth="1.2" /></g>}
        {L.glasses === true && <g stroke="#111" strokeWidth="1.8" fill="#bfdbfe" fillOpacity="0.15"><rect x="35" y="40" width="13" height="10" rx="3" /><rect x="52" y="40" width="13" height="10" rx="3" /><path d="M48 44 Q50 42.6 52 44 M35 43 L31 42 M65 43 L69 42" fill="none" /></g>}
        {/* Nase */}
        <path d="M50 46 Q48 52 47 54 Q49.5 56 52.5 54.5" stroke={L.skinD} strokeWidth="1.3" fill="none" strokeLinecap="round" />
        <ellipse cx="50" cy="51" rx="1.4" ry="3" fill="#ffffff" opacity="0.12" />
        {L.wrinkles && <path d="M41 33 Q50 31 59 33 M43 35.5 Q50 34 57 35.5 M40 55 Q41 59 43 60 M60 55 Q59 59 57 60" stroke={L.skinD} strokeWidth="0.7" fill="none" />}
        {/* Wangen */}
        {!L.stern && <><ellipse cx="38" cy="54" rx="3.5" ry="2" fill="#f87171" opacity="0.18" /><ellipse cx="62" cy="54" rx="3.5" ry="2" fill="#f87171" opacity="0.18" /></>}
        {L.goatee && <><path d="M44 57.5 Q50 55.5 56 57.5" stroke={L.goatee} strokeWidth="1.8" fill="none" strokeLinecap="round" /><path d="M46 62 Q50 66.5 54 62 L53 64.5 Q50 67 47 64.5 Z" fill={L.goatee} /></>}
        {L.mustache && <path d="M42.5 56.6 Q46 54 50 55.4 Q54 54 57.5 56.6 Q54 58.2 50 57 Q46 58.2 42.5 56.6 Z" fill={L.mustache} />}
        {L.soul && <path d="M48.5 63 L51.5 63 L50 65.5 Z" fill={L.mustache} />}
        {/* Mund */}
        {L.stern ? <path d="M44.5 60.5 Q50 59 55.5 60.5" stroke="#3b1d14" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          : L.grin ? <><path d="M41.5 57.5 Q50 67 58.5 57.5 Z" fill="#7f1d1d" /><path d="M42.5 58 Q50 60.5 57.5 58 L57 59.6 Q50 61.5 43 59.6 Z" fill="#fff" /></>
          : L.smirk ? <path d="M45 59.5 Q51 61.5 56 58" stroke="#7a3b2e" strokeWidth="1.7" fill="none" strokeLinecap="round" />
          : <path d="M45 59.5 Q50 62.5 55 59.5" stroke={L.lips || '#7a3b2e'} strokeWidth={L.lips ? 2.6 : 1.7} fill="none" strokeLinecap="round" />}
        {L.jowls && <path d="M38 60 Q40 64 44 65.5 M62 60 Q60 64 56 65.5" stroke={L.skinD} strokeWidth="0.7" fill="none" />}
        {L.hoops && <><circle cx="30.5" cy="55" r="2.6" stroke="#facc15" strokeWidth="1.1" fill="none" /><circle cx="69.5" cy="55" r="2.6" stroke="#facc15" strokeWidth="1.1" fill="none" /></>}
      </g>
      <circle cx="50" cy="50" r="49" fill="none" stroke="#ffffff" strokeOpacity="0.25" strokeWidth="1.5" />
    </svg>
  );
}
